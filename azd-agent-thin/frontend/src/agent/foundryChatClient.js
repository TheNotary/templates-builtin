// Chat client for a model deployment on Microsoft Foundry, via the OpenAI
// Responses API (v1):
//
//   POST {endpoint}/openai/v1/responses
//
// Mirrors Microsoft Agent Framework's chat client (Python/.NET only): it knows
// how to talk to the service and nothing about agents or conversations. The
// caller supplies a Microsoft Entra access token (audience
// https://cognitiveservices.azure.com); no API key ever reaches the browser.
import OpenAI, { APIError } from 'openai';

export class FoundryChatError extends Error {
    constructor(message, { status, code, cause } = {}) {
        super(message, { cause });
        this.name = 'FoundryChatError';
        this.status = status;
        this.code = code;
    }
}

function toFoundryChatError(error) {
    if (error instanceof FoundryChatError) return error;
    if (error instanceof APIError) {
        return new FoundryChatError(error.error?.message ?? error.message, {
            status: error.status,
            code: error.code ?? error.error?.code,
            cause: error,
        });
    }
    return new FoundryChatError(error?.message ?? String(error), { cause: error });
}

export function createFoundryChatClient({
    endpoint,
    deploymentName,
    getAccessToken,
    fetchImpl,
    maxRetries,
}) {
    const openai = new OpenAI({
        baseURL: `${endpoint.replace(/\/+$/, '')}/openai/v1`,
        // Called before every request, so MSAL can hand out a fresh token.
        apiKey: () => getAccessToken(),
        // Safe here: the credential is the signed-in user's short-lived token, not a secret.
        dangerouslyAllowBrowser: true,
        ...(fetchImpl && { fetch: fetchImpl }),
        ...(maxRetries !== undefined && { maxRetries }),
    });

    function buildRequest({ instructions, input, previousResponseId, textFormat }) {
        return {
            model: deploymentName,
            // Instructions go in as a developer message rather than the `instructions`
            // field: JSON mode requires the word "json" in the input messages.
            input: [
                ...(instructions ? [{ role: 'developer', content: instructions }] : []),
                { role: 'user', content: input },
            ],
            // Store the response so the next turn can continue from it (service-managed context).
            store: true,
            ...(previousResponseId && { previous_response_id: previousResponseId }),
            ...(textFormat && { text: { format: textFormat } }),
        };
    }

    return {
        deploymentName,

        async getResponse(options) {
            try {
                const response = await openai.responses.create(buildRequest(options));
                return {
                    responseId: response.id,
                    text: response.output_text,
                    usage: response.usage,
                };
            } catch (error) {
                throw toFoundryChatError(error);
            }
        },

        // Yields { type: 'delta', text } as text arrives, then one
        // { type: 'done', responseId, text, usage }.
        async *getStreamingResponse(options) {
            try {
                const stream = await openai.responses.create({
                    ...buildRequest(options),
                    stream: true,
                });
                let text = '';
                for await (const event of stream) {
                    switch (event.type) {
                        case 'response.output_text.delta':
                            text += event.delta;
                            yield { type: 'delta', text: event.delta };
                            break;
                        case 'response.completed':
                            yield {
                                type: 'done',
                                responseId: event.response.id,
                                text,
                                usage: event.response.usage,
                            };
                            return;
                        case 'response.failed':
                        case 'response.incomplete':
                            throw new FoundryChatError(
                                event.response.error?.message ??
                                    event.response.incomplete_details?.reason ??
                                    'The model did not finish its response.',
                                { code: event.response.error?.code },
                            );
                        case 'error':
                            throw new FoundryChatError(event.message, { code: event.code });
                        default:
                            break;
                    }
                }
                throw new FoundryChatError('The response stream ended unexpectedly.');
            } catch (error) {
                throw toFoundryChatError(error);
            }
        },
    };
}
