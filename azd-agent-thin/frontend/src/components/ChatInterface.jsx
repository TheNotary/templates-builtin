import { useEffect, useRef, useState } from 'react';
import { config } from '../config.js';
import { useConceptAgent } from '../hooks/useConceptAgent.js';
import { useConceptChat } from '../hooks/useConceptChat.js';
import { EXAMPLE_CONCEPTS } from '../samples/concepts.js';
import ChatMessage from './ChatMessage.jsx';

export default function ChatInterface() {
    const agent = useConceptAgent();
    const { messages, busy, error, send, reset } = useConceptChat(agent);
    const [draft, setDraft] = useState('');
    const endRef = useRef(null);

    useEffect(() => {
        endRef.current?.scrollIntoView?.({ block: 'end' });
    }, [messages]);

    async function submit(text) {
        if (!text.trim() || busy) return;
        setDraft('');
        const ok = await send(text);
        if (!ok) setDraft(text);
    }

    function onKeyDown(event) {
        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            submit(draft);
        }
    }

    return (
        <section className="chat-interface">
            <div className="chat-toolbar">
                <span className="model">{config.deploymentName}</span>
                <button type="button" onClick={reset} disabled={busy || messages.length === 0}>
                    New chat
                </button>
            </div>

            {messages.length === 0 && (
                <div className="chat-empty">
                    <p>
                        List a few related concepts and get back a JSON schema of their hierarchy.
                        Follow up to refine it.
                    </p>
                    <ul className="examples">
                        {EXAMPLE_CONCEPTS.map((example) => (
                            <li key={example}>
                                <button
                                    type="button"
                                    className="example"
                                    disabled={busy}
                                    onClick={() => submit(example)}
                                >
                                    {example}
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            <ol className="chat-log" aria-live="polite">
                {messages.map((message) => (
                    <ChatMessage key={message.id} message={message} />
                ))}
            </ol>
            <div ref={endRef} />

            {error && (
                <p className="error" role="alert">
                    {error}
                </p>
            )}

            <form
                className="composer"
                onSubmit={(event) => {
                    event.preventDefault();
                    submit(draft);
                }}
            >
                <label htmlFor="concepts" className="visually-hidden">
                    Concepts
                </label>
                <textarea
                    id="concepts"
                    className="state-entry"
                    rows={2}
                    value={draft}
                    placeholder={EXAMPLE_CONCEPTS[0]}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={onKeyDown}
                />
                <button type="submit" className="primary" disabled={busy || !draft.trim()}>
                    {busy ? 'Thinking…' : 'Send'}
                </button>
            </form>
        </section>
    );
}
