import { useState } from 'react';

function CopyButton({ text }) {
    const [copied, setCopied] = useState(false);

    async function copy() {
        await navigator.clipboard.writeText(text);
        setCopied(true);
    }

    return (
        <button type="button" className="copy" onClick={copy}>
            {copied ? 'Copied' : 'Copy'}
        </button>
    );
}

export default function ChatMessage({ message }) {
    if (message.role === 'user') {
        return (
            <li className="message user">
                <p>{message.text}</p>
            </li>
        );
    }

    const body = message.json ? JSON.stringify(message.json, null, 2) : message.text;
    return (
        <li className="message assistant" aria-busy={message.pending ? 'true' : 'false'}>
            {message.pending && !body && <p className="muted">Thinking…</p>}
            {body && (
                <pre className="json-block">
                    <code>{body}</code>
                </pre>
            )}
            {message.parseError && <p className="error">{message.parseError}</p>}
            {message.json && <CopyButton text={body} />}
        </li>
    );
}
