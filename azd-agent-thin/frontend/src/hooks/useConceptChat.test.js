import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AgentThread } from '../agent/chatAgent.js';
import { useConceptChat } from './useConceptChat.js';

function fakeAgent(reply) {
    const threads = [];
    return {
        threads,
        getNewThread: vi.fn(() => {
            const thread = new AgentThread();
            threads.push(thread);
            return thread;
        }),
        runStream: vi.fn(reply),
    };
}

const schemaReply = async function* () {
    yield { type: 'delta', text: '{"title":' };
    yield { type: 'delta', text: '"Library"}' };
    yield { type: 'done', responseId: 'resp_1', text: '{"title":"Library"}' };
};

describe('useConceptChat', () => {
    it('streams the reply and parses the JSON', async () => {
        const agent = fakeAgent(schemaReply);
        const { result } = renderHook(() => useConceptChat(agent));

        let ok;
        await act(async () => {
            ok = await result.current.send('  library, book  ');
        });

        expect(ok).toBe(true);
        expect(agent.runStream).toHaveBeenCalledWith('library, book', {
            thread: agent.threads[0],
        });
        expect(result.current.busy).toBe(false);
        expect(result.current.error).toBeNull();
        expect(result.current.messages).toEqual([
            { id: 1, role: 'user', text: 'library, book' },
            {
                id: 2,
                role: 'assistant',
                text: '{"title":"Library"}',
                pending: false,
                json: { title: 'Library' },
            },
        ]);
    });

    it('keeps using the same thread for follow-ups', async () => {
        const agent = fakeAgent(schemaReply);
        const { result } = renderHook(() => useConceptChat(agent));

        await act(() => result.current.send('library'));
        await act(() => result.current.send('add publisher'));

        expect(agent.getNewThread).toHaveBeenCalledTimes(1);
        expect(agent.runStream.mock.calls[1][1].thread).toBe(agent.threads[0]);
        expect(result.current.messages).toHaveLength(4);
    });

    it('flags replies that are not JSON', async () => {
        const agent = fakeAgent(async function* () {
            yield { type: 'done', responseId: 'resp_1', text: 'not json' };
        });
        const { result } = renderHook(() => useConceptChat(agent));

        await act(() => result.current.send('library'));

        expect(result.current.messages[1]).toMatchObject({
            text: 'not json',
            parseError: 'The reply was not valid JSON.',
        });
    });

    it('drops a failed turn and reports the error', async () => {
        const agent = fakeAgent(async function* () {
            yield { type: 'delta', text: '{' };
            throw new Error('Principal does not have access.');
        });
        const { result } = renderHook(() => useConceptChat(agent));

        let ok;
        await act(async () => {
            ok = await result.current.send('library');
        });

        expect(ok).toBe(false);
        expect(result.current.messages).toEqual([]);
        expect(result.current.error).toBe('Principal does not have access.');
        expect(result.current.busy).toBe(false);
    });

    it('ignores blank messages', async () => {
        const agent = fakeAgent(schemaReply);
        const { result } = renderHook(() => useConceptChat(agent));

        await act(async () => {
            expect(await result.current.send('   ')).toBe(false);
        });
        expect(agent.runStream).not.toHaveBeenCalled();
    });

    it('starts a new thread on reset', async () => {
        const agent = fakeAgent(schemaReply);
        const { result } = renderHook(() => useConceptChat(agent));

        await act(() => result.current.send('library'));
        act(() => result.current.reset());
        await act(() => result.current.send('company'));

        expect(agent.threads).toHaveLength(2);
        expect(agent.runStream.mock.calls[1][1].thread).toBe(agent.threads[1]);
        expect(result.current.messages).toHaveLength(2);
    });
});
