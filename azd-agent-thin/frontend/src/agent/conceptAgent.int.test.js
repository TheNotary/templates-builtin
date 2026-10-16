// Live checks against the deployed model. Run `azd provision` and `az login` first.
import { describe, expect, inject, it } from 'vitest';
import { FoundryChatError, createFoundryChatClient } from './foundryChatClient.js';
import { createConceptAgent } from './conceptAgent.js';

const endpoint = inject('endpoint');
const deploymentName = inject('deploymentName');
const accessToken = inject('accessToken');

function conceptAgent(token = accessToken) {
    return createConceptAgent(
        createFoundryChatClient({ endpoint, deploymentName, getAccessToken: async () => token }),
    );
}

const CONCEPTS = ['library', 'author', 'book', 'chapter', 'page', 'paragraph', 'sentence'];

describe('concept agent (live)', () => {
    it('returns a JSON schema covering every concept, and refines it on follow-up', async () => {
        const agent = conceptAgent();
        const thread = agent.getNewThread();

        const first = await agent.run(CONCEPTS.join(', '), { thread });
        const schema = JSON.parse(first.text);

        expect(schema).toBeTypeOf('object');
        expect(schema.$schema).toMatch(/json-schema\.org/);
        const firstText = first.text.toLowerCase();
        CONCEPTS.forEach((concept) => expect(firstText).toContain(concept));
        expect(thread.serviceThreadId).toBe(first.responseId);

        const updates = [];
        for await (const update of agent.runStream('Add a publisher.', { thread })) {
            updates.push(update);
        }
        const done = updates.at(-1);

        expect(updates.filter((u) => u.type === 'delta').length).toBeGreaterThan(0);
        expect(done.type).toBe('done');
        const refinedText = done.text.toLowerCase();
        expect(JSON.parse(done.text)).toBeTypeOf('object');
        // The follow-up only works if the earlier concepts were kept in context.
        expect(refinedText).toContain('publisher');
        expect(refinedText).toContain('paragraph');
        expect(thread.serviceThreadId).toBe(done.responseId);
        expect(thread.messages).toHaveLength(4);
    });

    it('rejects an invalid token', async () => {
        const error = await conceptAgent('not-a-token')
            .run('library, book')
            .catch((e) => e);

        expect(error).toBeInstanceOf(FoundryChatError);
        expect(error.status).toBe(401);
    });
});
