import type { FixedFileReference } from '../../../operations/contracts/resource-public.api.ts'
import type { ResourceRef } from '../../../../core/resource/resource-ref.core.ts'
import type { CandidateFields } from '../../domain/channel-conversation-candidate.entity.ts'

/** 交談用例以群組、目的地與儲存庫定位政策。異動命令依其效果攜帶適用的政策世代與來源版本。 */
export type ConversationInput = {
  groupId: string
  destination: string
  resource: ResourceRef<'Repository'>
} & (
  | {
      action: 'conversation-enable'
      membersNotifiedAndAuthorized: true
      notice: string
      authors: Array<string>
      retentionHours: number
      candidateTimeZone?: string
      includeMediaInAnswers?: boolean
      memberAnswers?: Array<{ userId: string; name: string }>
      aliases?: Array<{ alias: string; term: string }>
      questionLimit?: number
      semantic?: boolean
      processAttachmentContent?: boolean
      collectAttachmentMetadata?: boolean
      archiveAttachmentsToFiles?: boolean
    }
  | {
      action: 'conversation-query'
      history?: { policyId: string; before?: number; limit?: number; query?: string }
    }
  | { action: 'conversation-reindex'; vectors?: boolean; policyId: string; before?: number }
  | { action: 'conversation-note'; policyId: string; text: string }
  | {
      action: 'conversation-private-search'
      policyId: string
      query: string
      groups: Array<{ groupId: string; policyId: string }>
    }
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
  | (ToolReference &
      (
        | {
            action:
              | 'conversation-complete-item'
              | 'conversation-cancel-arrangement'
              | 'conversation-withdraw-announcement'
          }
        | { action: 'conversation-change-date'; date: string | null; expectedDate: string | null }
        | {
            action: 'conversation-submit-expense'
            evidence: FixedFileReference
          }
      ))
  | {
      action: 'conversation-set-digest'
      policyId: string
      version: number
      recipient: string | null
      notice?: string
    }
)

type ToolReference = {
  policyId: string
  itemId: string
  origin: 'message' | 'candidate'
  sourceVersion: number
}

/** The settings panel needs counts and configuration, never message bodies. */
export type AssistantSettings = { status: 'ok'; destination: string; configured: boolean } & (
  | { state: 'inactive' | 'expired'; self?: string }
  | {
      state: 'active'
      paused?: boolean
      policyId: string
      expiresAt: number
      owner: boolean
      authors: number
      timeZone?: string
      media: boolean
      metadata: boolean
      mediaAnswers: boolean
      collected: number
      texts: number
      covered: number
      pending: number
      blocked: number
    }
)
