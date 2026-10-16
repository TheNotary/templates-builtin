import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AgentThread } from '../agent/chatAgent.js';
import ChatInterface from './ChatInterface.jsx';

const agent = {
    getNewThread: () => new AgentThread(),
    runStream: vi.fn(),
};

vi.mock('../hooks/useConceptAgent.js', () => ({ useConceptAgent: () => agent }));

const schema = { $schema: 'https://json-schema.org/draft/2020-12/schema', title: 'Library' };

describe('ChatInterface', () => {
    beforeEach(() => {
        agent.runStream.mockReset();
        agent.runStream.mockImplementation(async function* () {
            yield { type: 'done', responseId: 'resp_1', text: JSON.stringify(schema) };
        });
    });

    it('sends the concepts on Enter and shows the schema', async () => {
        const user = userEvent.setup();
        const { container } = render(<ChatInterface />);

        const input = screen.getByLabelText('Concepts');
        await user.type(input, 'library, book{Enter}');

        expect(agent.runStream).toHaveBeenCalledWith('library, book', expect.anything());
        expect(screen.getByText('library, book')).toBeTruthy();
        expect(container.querySelector('.json-block code').textContent).toBe(
            JSON.stringify(schema, null, 2),
        );
        expect(screen.getByRole('button', { name: 'Copy' })).toBeTruthy();
        expect(input.value).toBe('');
    });

    it('sends an example concept list', async () => {
        const user = userEvent.setup();
        render(<ChatInterface />);

        await user.click(
            screen.getByRole('button', {
                name: 'library, author, book, chapter, page, paragraph, sentence',
            }),
        );

        expect(agent.runStream).toHaveBeenCalledWith(
            'library, author, book, chapter, page, paragraph, sentence',
            expect.anything(),
        );
    });

    it('restores the draft and shows the error when the call fails', async () => {
        agent.runStream.mockImplementation(async function* () {
            yield* [];
            throw new Error('Principal does not have access.');
        });
        const user = userEvent.setup();
        render(<ChatInterface />);

        const input = screen.getByLabelText('Concepts');
        await user.type(input, 'library{Enter}');

        expect(screen.getByRole('alert').textContent).toBe('Principal does not have access.');
        expect(input.value).toBe('library');
    });

    it('clears the conversation on New chat', async () => {
        const user = userEvent.setup();
        render(<ChatInterface />);

        await user.type(screen.getByLabelText('Concepts'), 'library{Enter}');
        await user.click(screen.getByRole('button', { name: 'New chat' }));

        expect(screen.queryByText('library')).toBeNull();
        expect(screen.getByRole('button', { name: 'New chat' }).disabled).toBe(true);
    });
});
