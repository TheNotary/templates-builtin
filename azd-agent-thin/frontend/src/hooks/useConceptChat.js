import { useCallback, useRef, useState } from 'react';

function parseReply(text) {
    try {
        return { json: JSON.parse(text) };
    } catch {
        return { parseError: 'The reply was not valid JSON.' };
    }
}

// Chat state for an agent: one thread, streamed replies, parsed JSON.
export function useConceptChat(agent) {
    const [messages, setMessages] = useState([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const threadRef = useRef(null);
    const busyRef = useRef(false);
    const nextIdRef = useRef(1);

    // Resolves true once the reply is complete, false if the turn failed.
    const send = useCallback(
        async (text) => {
            const content = text.trim();
            if (!content || busyRef.current) return false;

            threadRef.current ??= agent.getNewThread();
            const userId = nextIdRef.current++;
            const assistantId = nextIdRef.current++;
            const updateReply = (patch) =>
                setMessages((current) =>
                    current.map((m) => (m.id === assistantId ? { ...m, ...patch(m) } : m)),
                );

            busyRef.current = true;
            setBusy(true);
            setError(null);
            setMessages((current) => [
                ...current,
                { id: userId, role: 'user', text: content },
                { id: assistantId, role: 'assistant', text: '', pending: true },
            ]);

            try {
                for await (const update of agent.runStream(content, {
                    thread: threadRef.current,
                })) {
                    if (update.type === 'delta') {
                        updateReply((m) => ({ text: m.text + update.text }));
                    } else if (update.type === 'done') {
                        updateReply(() => ({
                            text: update.text,
                            pending: false,
                            ...parseReply(update.text),
                        }));
                    }
                }
                return true;
            } catch (err) {
                // The failed turn never joined the thread; drop it from the log too.
                setMessages((current) =>
                    current.filter((m) => m.id !== userId && m.id !== assistantId),
                );
                setError(err.message);
                return false;
            } finally {
                busyRef.current = false;
                setBusy(false);
            }
        },
        [agent],
    );

    const reset = useCallback(() => {
        if (busyRef.current) return;
        threadRef.current = agent.getNewThread();
        setMessages([]);
        setError(null);
    }, [agent]);

    return { messages, busy, error, send, reset };
}
