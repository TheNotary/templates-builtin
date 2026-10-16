import { ChatAgent } from './chatAgent.js';

export const CONCEPT_INSTRUCTIONS = `Show the user a JSON schema that represents the hierarchy and relationships of the concepts specified.

The user lists a few related concepts, for example: library, author, book, chapter, page, paragraph, sentence.
Reply with a single JSON object and nothing else: a JSON Schema (draft 2020-12) that models those concepts.
- Set "$schema" to "https://json-schema.org/draft/2020-12/schema" and give the root a "title" and "description".
- The root describes the concept at the top of the hierarchy.
- Define every other concept once under "$defs" and refer to it with "$ref".
- Nest each concept under its parent: an array property (with "items") when the parent holds many, an object property when it holds one.
- Model relationships that cut across the hierarchy (for example a book's author) with "$ref" rather than duplicating a definition.
- Give each concept a "description" of its place in the hierarchy, a few representative scalar properties (for example "title" or "number"), and a "required" list.
When the user follows up, reply with the full updated schema. If the request is not a list of concepts, still reply with the closest matching schema and state your assumptions in the root "description".`;

export function createConceptAgent(chatClient) {
    return new ChatAgent({
        chatClient,
        name: 'ConceptHierarchyAgent',
        instructions: CONCEPT_INSTRUCTIONS,
        textFormat: { type: 'json_object' },
    });
}
