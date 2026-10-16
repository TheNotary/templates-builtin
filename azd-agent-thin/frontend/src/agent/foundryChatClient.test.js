// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { FoundryChatError, createFoundryChatClient } from './foundryChatClient.js';

const endpoint = 'https://example.services.ai.azure.com/';

function jsonResponse(status, body) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
    });
}

function sseResponse(events) {
    const body = events
        .map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`)
        .join('');
    return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
}

const completedResponse = {
    id: 'resp_1',
    object: 'response',
    status: 'completed',
    output: [
        {
            type: 'message',
            id: 'msg_1',
            role: 'assistant',
            status: 'completed',
            content: [{ type: 'output_text', text: '{"title":"Library"}', annotations: [] }],
        },
    ],
    usage: { input_tokens: 10, output_tokens: 5, total_tokens: 15 },
};

function setup(responder) {
    const fetchImpl = vi.fn(async () => responder());
    const getAccessToken = vi.fn(async () => 'token-123');
    const client = createFoundryChatClient({
        endpoint,
        deploymentName: 'foo-bar-deployment',
        getAccessToken,
        fetchImpl,
        maxRetries: 0,
    });
    const lastRequest = () => {
        const [url, init] = fetchImpl.mock.calls.at(-1);
        return {
            url: String(url),
            headers: new Headers(init.headers),
            body: JSON.parse(init.body),
        };
    };
    return { client, fetchImpl, getAccessToken, lastRequest };
}

describe('getResponse', () => {
    it('posts to the v1 Responses API with the Entra token', async () => {
        const { client, lastRequest, getAccessToken } = setup(() =>
            jsonResponse(200, completedResponse),
        );

        const result = await client.getResponse({
            instructions: 'Be helpful.',
            input: 'library, book',
            previousResponseId: 'resp_0',
            textFormat: { type: 'json_object' },
        });

        const request = lastRequest();
        expect(request.url).toBe('https://example.services.ai.azure.com/openai/v1/responses');
        expect(request.headers.get('authorization')).toBe('Bearer token-123');
        expect(request.body).toMatchObject({
            model: 'foo-bar-deployment',
            input: [
                { role: 'developer', content: 'Be helpful.' },
                { role: 'user', content: 'library, book' },
            ],
            store: true,
            previous_response_id: 'resp_0',
            text: { format: { type: 'json_object' } },
        });
        expect(getAccessToken).toHaveBeenCalled();
        expect(result).toEqual({
            responseId: 'resp_1',
            text: '{"title":"Library"}',
            usage: completedResponse.usage,
        });
    });

    it('starts a new conversation when there is no previous response', async () => {
        const { client, lastRequest } = setup(() => jsonResponse(200, completedResponse));

        await client.getResponse({ instructions: 'x', input: 'y' });

        expect(lastRequest().body).not.toHaveProperty('previous_response_id');
        expect(lastRequest().body).not.toHaveProperty('text');
    });

    it('surfaces the service error envelope', async () => {
        const { client } = setup(() =>
            jsonResponse(401, {
                error: { code: 'PermissionDenied', message: 'Principal does not have access.' },
            }),
        );

        const error = await client.getResponse({ instructions: 'x', input: 'y' }).catch((e) => e);

        expect(error).toBeInstanceOf(FoundryChatError);
        expect(error.status).toBe(401);
        expect(error.code).toBe('PermissionDenied');
        expect(error.message).toBe('Principal does not have access.');
    });

    it('wraps token failures', async () => {
        const client = createFoundryChatClient({
            endpoint,
            deploymentName: 'foo-bar-deployment',
            getAccessToken: async () => {
                throw new Error('interaction required');
            },
            fetchImpl: vi.fn(),
            maxRetries: 0,
        });

        await expect(client.getResponse({ instructions: 'x', input: 'y' })).rejects.toThrow(
            FoundryChatError,
        );
    });
});

describe('getStreamingResponse', () => {
    async function collect(iterator) {
        const updates = [];
        for await (const update of iterator) updates.push(update);
        return updates;
    }

    it('yields text deltas, then the completed response', async () => {
        const { client, lastRequest } = setup(() =>
            sseResponse([
                { type: 'response.created', sequence_number: 0, response: { id: 'resp_1' } },
                { type: 'response.output_text.delta', sequence_number: 1, delta: '{"title":' },
                { type: 'response.output_text.delta', sequence_number: 2, delta: '"Library"}' },
                { type: 'response.completed', sequence_number: 3, response: completedResponse },
            ]),
        );

        const updates = await collect(
            client.getStreamingResponse({ instructions: 'x', input: 'library' }),
        );

        expect(lastRequest().body.stream).toBe(true);
        expect(updates).toEqual([
            { type: 'delta', text: '{"title":' },
            { type: 'delta', text: '"Library"}' },
            {
                type: 'done',
                responseId: 'resp_1',
                text: '{"title":"Library"}',
                usage: completedResponse.usage,
            },
        ]);
    });

    it('throws when the response fails', async () => {
        const { client } = setup(() =>
            sseResponse([
                {
                    type: 'response.failed',
                    sequence_number: 0,
                    response: {
                        ...completedResponse,
                        status: 'failed',
                        error: { code: 'server_error', message: 'Something broke.' },
                    },
                },
            ]),
        );

        const error = await collect(
            client.getStreamingResponse({ instructions: 'x', input: 'y' }),
        ).catch((e) => e);

        expect(error).toBeInstanceOf(FoundryChatError);
        expect(error.code).toBe('server_error');
        expect(error.message).toBe('Something broke.');
    });

    it('throws when the stream ends without completing', async () => {
        const { client } = setup(() =>
            sseResponse([{ type: 'response.output_text.delta', sequence_number: 0, delta: '{' }]),
        );

        await expect(
            collect(client.getStreamingResponse({ instructions: 'x', input: 'y' })),
        ).rejects.toThrow('ended unexpectedly');
    });
});
