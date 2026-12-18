import { isValiError } from 'valibot'
import { MissingStructuredOutput } from './request.server.ts'

/** Never retain model text or raw validation issues in errors crossing the provider boundary. */
export class InvalidConversationOutput extends Error {}

export function invalidConversationOutput(error: unknown) {
  return (
    error instanceof InvalidConversationOutput ||
    error instanceof MissingStructuredOutput ||
    error instanceof SyntaxError ||
    isValiError(error)
  )
}
