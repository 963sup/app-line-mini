import { conversationProviders } from '../../../adapters/out/integrations/conversation-providers.server.ts'
import type { ReserveCost } from '../../../infrastructure/integrations/openai/conversation-cost.server.ts'
import {
  invalidStructuredOutput,
  structuredResponse,
} from '../../../infrastructure/integrations/openai/structured-response.server.ts'

export const { summaryProvider } = conversationProviders(
  structuredResponse,
  invalidStructuredOutput,
)

export function budgetedProviders(reserve: ReserveCost) {
  return conversationProviders(
    (name, instructions, input, schema) =>
      structuredResponse(name, instructions, input, schema, reserve),
    invalidStructuredOutput,
  )
}
