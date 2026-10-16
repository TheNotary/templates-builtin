import { describe, expect, it, vi } from 'vitest';
import { AgentThread, ChatAgent } from './chatAgent.js';
import { CONCEPT_INSTRUCTIONS, createConceptAgent } from './conceptAgent.js';

function fakeChatClient() {
    let n = 0;
    return {
        getResponse: vi.fn(async ({ input }) => ({
            responseId: `resp_${++n}`,
            text: `re: ${input}`,
        })),
        getStreamingResponse: vi.fn(async function* ({ input }) {
            yield { type: 'delta', text: 're: ' };
            yield { type: 'delta', text: input };
            yield { type: 'done', responseId: `resp_${++n}`, text: `re: ${input}` };
        }),
    };
}

describe('ChatAgent', () => {
    it('sends its instructions and continues the thread from the last response', async () => {
        const chatClient = fakeChatClient();
        const agent = new ChatAgent({
            chatClient,
            name: 'Test',
            instructions: 'Be brief.',
            textFormat: { type: 'json_object' },
        });
        const thread = agent.getNewThread();

        await agent.run('one', { thread });
        await agent.run('two', { thread });

        expect(chatClient.getResponse.mock.calls.map(([request]) => request)).toEqual([
            {
                instructions: 'Be brief.',
                input: 'one',
                previousResponseId: null,
                textFormat: { type: 'json_object' },
            },
            {
                instructions: 'Be brief.',
                input: 'two',
                previousResponseId: 'resp_1',
                textFormat: { type: 'json_object' },
            },
        ]);
        expect(thread.serviceThreadId).toBe('resp_2');
        expect(thread.messages).toEqual([
            { role: 'user', text: 'one' },
            { role: 'assistant', text: 're: one' },
            { role: 'user', text: 'two' },
            { role: 'assistant', text: 're: two' },
        ]);
    });

    it('uses a fresh thread when none is given', async () => {
        const agent = new ChatAgent({ chatClient: fakeChatClient(), instructions: 'x' });

        const result = await agent.run('hello');

        expect(result.thread).toBeInstanceOf(AgentThread);
        expect(result.thread.serviceThreadId).toBe('resp_1');
        expect(result.text).toBe('re: hello');
    });

    it('streams updates and records the turn once it completes', async () => {
        const agent = new ChatAgent({ chatClient: fakeChatClient(), instructions: 'x' });
        const thread = agent.getNewThread();

        const updates = [];
        for await (const update of agent.runStream('hi', { thread })) updates.push(update);

        expect(updates.map((u) => u.type)).toEqual(['delta', 'delta', 'done']);
        expect(thread.serviceThreadId).toBe('resp_1');
        expect(thread.messages).toHaveLength(2);
    });

    it('leaves the thread untouched when a turn fails', async () => {
        const chatClient = {
            getStreamingResponse: async function* () {
                yield { type: 'delta', text: 'partial' };
                throw new Error('boom');
            },
        };
        const agent = new ChatAgent({ chatClient, instructions: 'x' });
        const thread = agent.getNewThread();

        const run = async () => {
            for await (const update of agent.runStream('hi', { thread })) void update;
        };

        await expect(run()).rejects.toThrow('boom');
        expect(thread.serviceThreadId).toBeNull();
        expect(thread.messages).toEqual([]);
    });
});

describe('createConceptAgent', () => {
    it('asks for a JSON schema in JSON mode', () => {
        const agent = createConceptAgent(fakeChatClient());

        expect(agent.instructions).toBe(CONCEPT_INSTRUCTIONS);
        expect(agent.instructions).toContain(
            'Show the user a JSON schema that represents the hierarchy and relationships of the concepts specified.',
        );
        expect(agent.textFormat).toEqual({ type: 'json_object' });
    });
});
