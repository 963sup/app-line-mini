import type {
  CandidateProvider,
  SummaryProvider,
} from '../../../contexts/communication/contracts/channel-public.api.ts'

import { summarizeConversation } from './integrations-conversation-summary.server.ts'
import { extractConversationCandidates } from './integrations-conversation-candidates.server.ts'
import { InvalidConversationOutput } from './integrations-conversation-output.server.ts'
import type { StructuredResponse } from './integrations-conversation-output.server.ts'

/** Never forward upstream bodies, model output or SDK exceptions to the caller. */
export function conversationProviders(
  request: StructuredResponse,
  invalid: (error: unknown) => boolean,
) {
  async function invoke<T>(run: () => Promise<T>) {
    try {
      return await run()
    } catch (error) {
      throw new Error(
        error instanceof InvalidConversationOutput || invalid(error)
          ? '模型輸出不符合契約'
          : '模型服務呼叫失敗',
      )
    }
  }
  const summaryProvider: SummaryProvider = ({ question, previous, messages }) =>
    invoke(() =>
      summarizeConversation(
        {
          ...(question && { question }),
          previous,
          messages: messages.map(({ id, at, text }) => ({ id, at, text })),
        },
        request,
      ),
    )
  const candidateProvider: CandidateProvider = ({ messages, ...state }) =>
    invoke(() =>
      extractConversationCandidates(
        {
          ...state,
          messages: messages.map(({ id, at, text, authorIndex }) => ({
            id,
            at,
            text,
            author: 'member-' + authorIndex,
          })),
        },
        request,
      ),
    )
  return { summaryProvider, candidateProvider }
}
