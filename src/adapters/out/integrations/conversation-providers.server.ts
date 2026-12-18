import type {
  CandidateProvider,
  SummaryProvider,
} from '../../../contexts/repository/contracts/index.ts'

type Input = Parameters<CandidateProvider>[0]
type ExtractCandidates = (
  input: Omit<Input, 'messages'> & {
    messages: Array<{ id: string; at: number; text: string; author: string }>
  },
) => ReturnType<CandidateProvider>

/** Never forward upstream bodies, model output or SDK exceptions to the caller. */
export function conversationProviders(
  summarize: SummaryProvider,
  extract: ExtractCandidates,
  invalid: (error: unknown) => boolean,
) {
  async function invoke<T>(request: () => Promise<T>) {
    try {
      return await request()
    } catch (error) {
      throw new Error(invalid(error) ? '模型輸出不符合契約' : '模型服務呼叫失敗')
    }
  }
  const summaryProvider: SummaryProvider = ({ question, previous, messages }) =>
    invoke(() =>
      summarize({
        ...(question && { question }),
        previous,
        messages: messages.map(({ id, at, text }) => ({ id, at, text })),
      }),
    )
  const candidateProvider: CandidateProvider = ({ messages, ...state }) =>
    invoke(() =>
      extract({
        ...state,
        messages: messages.map(({ id, at, text, authorIndex }) => ({
          id,
          at,
          text,
          author: 'member-' + authorIndex,
        })),
      }),
    )
  return { summaryProvider, candidateProvider }
}
