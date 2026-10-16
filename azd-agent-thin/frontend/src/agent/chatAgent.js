// A small JavaScript counterpart to Microsoft Agent Framework's ChatAgent and
// AgentThread (the framework itself ships for Python, .NET and Go only).
//
//   const agent = new ChatAgent({ chatClient, name, instructions });
//   const thread = agent.getNewThread();
//   await agent.run('first message', { thread });
//   for await (const update of agent.runStream('follow-up', { thread })) { ... }
//
// The conversation context lives on the service: each thread remembers the id
// of its last stored response and continues from it (previous_response_id).

export class AgentThread {
    constructor() {
        this.serviceThreadId = null;
        this.messages = [];
    }
}

export class ChatAgent {
    constructor({ chatClient, name, instructions, textFormat }) {
        this.chatClient = chatClient;
        this.name = name;
        this.instructions = instructions;
        this.textFormat = textFormat;
    }

    getNewThread() {
        return new AgentThread();
    }

    async run(message, { thread = this.getNewThread() } = {}) {
        const response = await this.chatClient.getResponse(this.#request(message, thread));
        this.#record(thread, message, response);
        return { ...response, thread };
    }

    async *runStream(message, { thread = this.getNewThread() } = {}) {
        for await (const update of this.chatClient.getStreamingResponse(
            this.#request(message, thread),
        )) {
            if (update.type === 'done') this.#record(thread, message, update);
            yield update;
        }
    }

    // Instructions are not carried over by previous_response_id, so send them every turn.
    #request(message, thread) {
        return {
            instructions: this.instructions,
            input: message,
            previousResponseId: thread.serviceThreadId,
            textFormat: this.textFormat,
        };
    }

    // Only completed turns join the thread, so a failed turn can simply be retried.
    #record(thread, message, response) {
        thread.serviceThreadId = response.responseId;
        thread.messages.push(
            { role: 'user', text: message },
            { role: 'assistant', text: response.text },
        );
    }
}
