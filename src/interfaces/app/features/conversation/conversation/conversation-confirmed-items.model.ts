import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useQuery } from '@tanstack/react-query'
import type {
  CandidateFields,
  ConversationItem,
} from '../../../../../contexts/communication/contracts/channel-client.api'
import { conversationToolsKey } from '../conversation-query-keys.model'

export type Row = {
  item: ConversationItem | CandidateFields
  sourceId: string
  at: number
  groupId: string
  destination: string
  origin: 'message' | 'candidate'
  policyId: string
  itemId: string
  sourceVersion: number
  completedAt: number | null
  repositoryId: string
  expense?: { id: string; ownerId: string; state: keyof typeof expenseLabels }
}

export const expenseLabels = {
  get 'awaiting-evidence'() {
    return m.label_awaiting_evidence()
  },
  get pending() {
    return m.pending_review()
  },
  get approved() {
    return m.approved()
  },
  get rejected() {
    return m.rejected()
  },
} as const

export function day(row: Row) {
  if ('date' in row.item && row.item.date) return row.item.date
  const at = new Date(row.at)
  return (
    String(at.getFullYear()).padStart(4, '0') +
    '-' +
    String(at.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(at.getDate()).padStart(2, '0')
  )
}

/** Shared transport for the Conversation feature, with caller-controlled cancellation. */
export async function conversationRequest(subject: string, input: object, signal?: AbortSignal) {
  const response = await fetch('/api/line/group-notifications', {
    method: 'POST',
    signal,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...input, expectedSubject: subject }),
  })
  if (!response.ok) throw response
  return response
}

/** Reads the confirmed items for the current subject, optionally including digest configuration. */
export function useConfirmedItems(subject: string, includeDigestGroups = false) {
  return useQuery({
    queryKey: [...conversationToolsKey(subject), includeDigestGroups],
    enabled: !!subject,
    queryFn: async ({
      signal,
    }): Promise<{
      items: Array<Row>
      digestGroups?: Array<Pick<Row, 'groupId' | 'repositoryId' | 'destination' | 'policyId'>>
    }> => {
      return (
        await conversationRequest(
          subject,
          { action: 'conversation-tools', includeDigestGroups },
          signal,
        )
      ).json()
    },
  })
}
