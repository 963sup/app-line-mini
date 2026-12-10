import type { CandidateFields } from '../../../../domain/conversation/candidate.ts'

/** 交談用例以群組、目的地與儲存庫定位政策。異動命令依其效果攜帶適用的政策世代與來源版本。 */
export type ConversationInput = {
  groupId: string
  destination: string
  resource: { kind: 'Repository'; id: string }
} & (
  | {
      action: 'conversation-enable'
      membersNotifiedAndAuthorized: true
      notice: string
      authors: string[]
      retentionHours: number
      candidateTimeZone?: string
      includeMediaInAnswers?: boolean
      processAttachmentContent?: boolean
      collectAttachmentMetadata?: boolean
    }
  | { action: 'conversation-query' }
  | { action: 'conversation-summary' }
  | { action: 'conversation-digest-settings' }
  | { action: 'conversation-ask'; question: string }
  | { action: 'conversation-retry'; policyId: string }
  | { action: 'conversation-disable'; policyId: string }
  | { action: 'conversation-delete-message'; messageId: string }
  | { action: 'conversation-confirm'; policyId: string; messageId: string; sourceVersion: number }
  | {
      action: 'conversation-review-candidate'
      policyId: string
      candidateId: string
      revision: number
      decision: 'confirm' | 'reject' | 'edit'
      fields?: CandidateFields
    }
  | {
      action: 'conversation-complete-item'
      policyId: string
      itemId: string
      origin: 'message' | 'candidate'
      sourceVersion: number
    }
  | {
      action: 'conversation-set-digest'
      policyId: string
      version: number
      recipient: string | null
      notice?: string
    }
)
