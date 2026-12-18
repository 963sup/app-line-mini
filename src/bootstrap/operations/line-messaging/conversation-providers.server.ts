import { conversationProviders } from '../../../adapters/out/integrations/conversation-providers.server.ts'
import { extractConversationCandidates } from '../../../infrastructure/integrations/openai/conversation-candidates.server.ts'
import { summarizeWithOpenAI } from '../../../infrastructure/integrations/openai/conversation-summary.server.ts'
import { invalidConversationOutput } from '../../../infrastructure/integrations/openai/conversation-output.server.ts'

import type { ReserveCost } from '../../../infrastructure/integrations/openai/conversation-cost.server.ts'

export const { summaryProvider } = conversationProviders(
  summarizeWithOpenAI,
  extractConversationCandidates,
  invalidConversationOutput,
)

export function budgetedProviders(reserve: ReserveCost) {
  return conversationProviders(
    (input) => summarizeWithOpenAI(input, reserve),
    (input) => extractConversationCandidates(input, reserve),
    invalidConversationOutput,
  )
}
