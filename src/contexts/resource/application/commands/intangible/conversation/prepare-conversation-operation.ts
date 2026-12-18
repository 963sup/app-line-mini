import { noteChange } from './personal.ts'
import { proposal } from '../../../../domain/intangible/conversation/group-knowledge.ts'
import { expandQuestion } from '../../../../domain/intangible/conversation/confirmed-answer.ts'
import { answerSources } from '../../../queries/intangible/conversation/answer-conversation.ts'
import { searchEvidence } from '../../../queries/intangible/conversation/search-evidence.ts'
import type { ConversationEvidenceStore } from '../../../ports/out/intangible/conversation/evidence-store.ts'
import { collectConversationBatch } from './process-conversation-sources.ts'
import type { FixedFileReference } from '../../../../domain/information/asset.ts'
import { sameResourceRef } from '../../../../../../core/resource/ref.ts'
import type { ConversationInput } from '../../../ports/in/intangible/conversation/conversation-operation.ts'
import { hasPendingEvidence } from '../../../../domain/intangible/conversation/conversation.ts'
import type { Conversation } from '../../../../domain/intangible/conversation/conversation.ts'
import { decideDigestSubscription } from '../../../../domain/intangible/daily-digest/digest-subscription.ts'
import { confirmedTools } from '../../../../domain/intangible/confirmed-item/confirmed-tools.ts'
import type { Tool } from '../../../../domain/intangible/confirmed-item/confirmed-tools.ts'
import { decideCandidate } from '../../../../domain/intangible/conversation/review-candidates.ts'

/** 存取判定與保存均使用呼叫者的同一交易快照；外部模型工作只在交易提交後執行。 */
export async function prepareConversationOperation(
  subject: string,
  input: ConversationInput,
  record: Conversation | undefined,
  ports: {
    evidence: ConversationEvidenceStore
    recipientSubject: string | undefined
    mayManage: () => Promise<boolean>
    activeBinding: () => Promise<{ revision: string } | undefined>
    permitted: (record: Conversation) => Promise<boolean>
    transfer: (
      record: Conversation,
      item: Tool,
      command:
        | { action: 'adopt' | 'complete' | 'cancel' | 'withdraw' }
        | { action: 'change-date'; date: string | null; expectedDate: string | null }
        | { action: 'submit'; evidence: FixedFileReference },
    ) => Promise<{ status: 'ok' | 'conflict' | 'invalid' | 'forbidden' | 'not-found' }>
    save: (record: Conversation) => void
    revoke: (policyId: string, subject: string) => void
    now: () => number
    newId: () => string
  },
) {
  async function adopt(confirmed: Conversation, item: Tool) {
    const { status } = await ports.transfer(confirmed, item, { action: 'adopt' })
    if (status !== 'ok') return { status: status === 'invalid' ? 'invalid' : 'conflict' } as const
  }
  const { resource, action } = input
  if (action === 'conversation-set-digest' && input.recipient && ports.recipientSubject !== subject)
    return { status: 'forbidden' } as const
  if (!(await ports.mayManage())) return { status: 'forbidden' } as const
  if (
    action !== 'conversation-enable' &&
    record &&
    !sameResourceRef(record.policy.resource, resource)
  )
    return { status: 'conflict' } as const
  if (action === 'conversation-disable') {
    if (record && record.policy.id !== input.policyId) return { status: 'conflict' } as const
    if (record) ports.revoke(record.policy.id, subject)
    return { status: 'ok' } as const
  }
  const binding = await ports.activeBinding()
  if (!binding) return { status: 'forbidden' } as const
  if (action === 'conversation-enable') {
    if (record && (await ports.permitted(record))) return { status: 'conflict' } as const
    const now = ports.now()
    ports.save({
      policy: {
        id: ports.newId(),
        resource,
        subject,
        bindingRevision: binding.revision,
        ...(input.memberAnswers && { memberAnswers: input.memberAnswers }),
        ...(input.aliases && { aliases: input.aliases }),
        ...(input.semantic && { semantic: true }),
        ...(input.questionLimit !== undefined && { questionLimit: input.questionLimit }),
        ...(input.includeMediaInAnswers && { includeMediaInAnswers: true }),
        processAttachmentContent: input.processAttachmentContent === true,
        collectAttachmentMetadata: input.collectAttachmentMetadata === true,
        archiveAttachmentsToFiles: input.archiveAttachmentsToFiles === true,
        ...(input.candidateTimeZone && { candidateTimeZone: input.candidateTimeZone }),
        authors: [...new Set(input.authors)],
        notice: input.notice,
        startedAt: now,
        expiresAt: now + input.retentionHours * 3_600_000,
      },
      revision: 0,
      messages: [],
      removed: [],
      summary: null,
    })
    return { status: 'ok' } as const
  }
  if (!record || !(await ports.permitted(record))) return { status: 'not-found' } as const
  if (action === 'conversation-reindex') {
    if (
      subject !== record.policy.subject ||
      input.policyId !== record.policy.id ||
      !ports.evidence.reindex
    )
      return { status: 'forbidden' } as const
    return {
      status: 'ok',
      ...(await ports.evidence.reindex(
        input.policyId,
        input.before,
        ports.now(),
        !!(record.policy.includeMediaInAnswers && record.policy.processAttachmentContent),
      )),
    } as const
  }
  if (action === 'conversation-note') {
    if (subject !== record.policy.subject || input.policyId !== record.policy.id)
      return { status: 'forbidden' } as const
    ports.save(noteChange(record, input.text))
    return { status: 'ok' } as const
  }
  if (action === 'conversation-private-search') return { status: 'forbidden' } as const
  if (action === 'conversation-query' && input.history) {
    if (subject !== record.policy.subject) return { status: 'forbidden' } as const
    const { policyId, before, limit = 20 } = input.history
    if (policyId !== record.policy.id) return { status: 'conflict' } as const
    if (input.history.query) {
      if (before !== undefined) return { status: 'invalid' } as const
      return {
        status: 'ok',
        policyId,
        ...(await searchEvidence(
          ports.evidence,
          policyId,
          input.history.query,
          limit,
          record.policy,
        )),
      } as const
    }
    const rows = await ports.evidence.page(policyId, before, limit + 1)
    const history = rows.slice(0, limit).map((row) => {
      if (!('position' in row)) return row
      const { id, position, version, at, text, attachment } = row
      return { id, position, version, at, text, ...(attachment && { attachment }) }
    })
    const last = history.at(-1)
    return {
      status: 'ok',
      policyId,
      history,
      ...(rows.length > limit && last && 'position' in last && { before: last.position }),
    } as const
  }
  if (action === 'conversation-digest-settings' || action === 'conversation-set-digest') {
    const decision = decideDigestSubscription(record, subject, input, ports.now())
    if ('record' in decision && decision.record) {
      ports.save(decision.record)
      return { status: 'ok' } as const
    }
    return decision
  }
  if (
    action === 'conversation-complete-item' ||
    action === 'conversation-submit-expense' ||
    action === 'conversation-change-date' ||
    action === 'conversation-cancel-arrangement' ||
    action === 'conversation-withdraw-announcement'
  ) {
    if (record.policy.subject !== subject) return { status: 'forbidden' } as const
    const item = confirmedTools(record).find(
      (row) =>
        row.origin === input.origin &&
        row.id === input.itemId &&
        row.version === input.sourceVersion,
    )
    if (input.policyId !== record.policy.id || !item) return { status: 'conflict' } as const
    const kind = item.item.kind
    if (
      action === 'conversation-change-date' &&
      (kind === 'task' || kind === 'event' || kind === 'reminder')
    )
      return ports.transfer(record, item, {
        action: 'change-date',
        date: input.date,
        expectedDate: input.expectedDate,
      })
    if (action === 'conversation-submit-expense' && kind === 'expense')
      return ports.transfer(record, item, { action: 'submit', evidence: input.evidence })
    if (action === 'conversation-cancel-arrangement' && (kind === 'event' || kind === 'reminder'))
      return ports.transfer(record, item, { action: 'cancel' })
    if (action === 'conversation-withdraw-announcement' && kind === 'announcement')
      return ports.transfer(record, item, { action: 'withdraw' })
    if (action === 'conversation-complete-item' && (kind === 'task' || kind === 'reminder'))
      return ports.transfer(record, item, { action: 'complete' })
    return { status: 'conflict' } as const
  }
  if (action === 'conversation-retry') {
    if (record.policy.subject !== subject) return { status: 'forbidden' } as const
    if (record.policy.id !== input.policyId) return { status: 'conflict' } as const
    if (record.messages.some((m) => m.parsed?.state === 'blocked')) {
      const next = {
        ...record,
        revision: record.revision + 1,
        messages: record.messages.map((m) =>
          m.parsed?.state === 'blocked' ? { ...m, parsed: { state: 'pending' as const } } : m,
        ),
      }
      ports.save(next)
      return { status: 'retry', record: next } as const
    }
    return hasPendingEvidence(record)
      ? ({ status: 'retry', record } as const)
      : ({ status: 'ok' } as const)
  }
  if (action === 'conversation-delete-message') {
    const now = ports.now()
    const { next } = await collectConversationBatch(
      record,
      [{ kind: 'remove', id: input.messageId, at: now }],
      now,
      ports.evidence,
    )
    if (next !== record) ports.save(next)
    if (next.extractionPending?.length) return { status: 'recompute', record: next } as const
    return { status: 'ok' } as const
  }
  if (action === 'conversation-review-candidate') {
    if (record.policy.subject !== subject) return { status: 'forbidden' } as const
    const result = decideCandidate(record, input)
    if (result.status === 'ok' && input.decision === 'confirm') {
      const confirmed = result.record ?? record
      const reviewed = confirmed.candidates?.find((c) => c.id === input.candidateId)
      if (reviewed && proposal(reviewed)) {
        if (result.record) ports.save(result.record)
        return { status: 'ok' } as const
      }
      const item = confirmedTools(confirmed).find(
        (row) => row.origin === 'candidate' && row.id === input.candidateId,
      )
      if (!item) return { status: 'conflict' } as const
      const failed = await adopt(confirmed, item)
      if (failed) return failed
    }
    if ('record' in result && result.record) ports.save(result.record)
    return { status: result.status } as const
  }
  if (action === 'conversation-confirm') {
    const message = record.messages.find((row) => row.id === input.messageId)
    if (record.policy.subject !== subject) return { status: 'forbidden' } as const
    if (
      !message?.review ||
      message.at !== input.sourceVersion ||
      record.policy.id !== input.policyId
    )
      return { status: 'conflict' } as const
    const confirmed: Conversation =
      message.review === 'confirmed'
        ? record
        : {
            ...record,
            revision: record.revision + 1,
            messages: record.messages.map((row) =>
              row === message ? { ...row, review: 'confirmed' } : row,
            ),
          }
    const item = confirmedTools(confirmed).find(
      (row) => row.origin === 'message' && row.id === message.id,
    )
    if (item) {
      const failed = await adopt(confirmed, item)
      if (failed) return failed
    }
    if (confirmed !== record) ports.save(confirmed)
    return { status: 'ok' } as const
  }
  if (action === 'conversation-query')
    return {
      status: 'ok',
      summary: record.summary,
      policyId: record.policy.id,
      ...(record.policy.processAttachmentContent && {
        media: record.messages.flatMap((m) =>
          m.parsed
            ? [
                {
                  id: m.id,
                  attachment: m.attachment,
                  state: m.parsed.state,
                  ...(m.parsed.state === 'blocked' && { status: m.parsed.status }),
                },
              ]
            : [],
        ),
      }),
      collected: record.messages.length,
      covered: record.summary?.covered.length ?? 0,
    } as const
  if (action === 'conversation-ask') {
    if (subject !== record.policy.subject) return { status: 'forbidden' } as const
    const expanded = expandQuestion(record, input.question)
    const sources = await answerSources(record, ports.evidence, expanded)
    return { status: 'ready', record, answer: { ...sources, expanded } } as const
  }
  return { status: 'ready', record, answer: undefined } as const
}
