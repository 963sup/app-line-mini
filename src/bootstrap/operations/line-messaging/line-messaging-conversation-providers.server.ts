import { conversationProviders } from '../../../contexts/communication/adapters/outbound/integrations/integrations-conversation-providers.server.ts'
import type { ReserveCost } from '../../../infrastructure/integrations/openai/responses/openai-responses.server.ts'
import {
  createStructuredResponse,
  invalidStructuredOutput,
} from '../../../infrastructure/integrations/openai/responses/openai-responses.server.ts'

export function budgetedProviders(reserve: ReserveCost) {
  return conversationProviders(
    (name, instructions, input, schema) =>
      createStructuredResponse(name, instructions, input, schema, reserve),
    invalidStructuredOutput,
  )
}
