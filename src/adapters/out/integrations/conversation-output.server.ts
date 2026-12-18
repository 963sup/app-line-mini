export type StructuredResponse = (
  name: string,
  instructions: string,
  input: unknown,
  schema: object,
) => Promise<unknown>

export class InvalidConversationOutput extends Error {}
