import { awaitingEvidence, candidateSourceText } from './conversation.ts'
import type { Conversation } from './conversation.ts'
import type { Candidate, CandidateChange, CandidateFields } from './candidate.ts'

// 比對模型重述時統一全半形與空白，保留有業務意義的符號及原始顯示文字。
function comparableTitle(title: string) {
  return title
    .normalize('NFC')
    .replace(/[！-～]/gu, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .trim()
    .replace(/\s+/gu, ' ')
}

/** 每次模型輸出都是相對於特定來源快照的差異。識別、版本與人工決策由領域維護。 */
export function applyCandidateChanges(
  record: Conversation,
  changes: Array<CandidateChange>,
  newId: () => string,
) {
  const existing = new Map((record.candidates ?? []).map((c) => [c.id, c]))
  const allowed = new Set(record.messages.filter(candidateSourceText).map((m) => m.id))
  const changed = new Set<string>()
  for (const { target, cancel, sources, ...fields } of changes) {
    const old = target === null ? undefined : existing.get(target)
    if (target !== null && (!old || changed.has(target))) throw Error('未知或重複的候選識別')
    if (
      !sources.every((id) => allowed.has(id)) ||
      !sources.some((id) => record.extractionPending?.includes(id))
    )
      throw Error('候選引用與本次來源不符')
    // Once reviewed, only the destination can change a formal resource.
    if (old && old.status !== 'pending') continue
    if (cancel && !old) throw Error('取消須指定既有候選')
    // 同批模型結果可能重述同一建議。不同來源或不同事項仍可各自成立。
    const uniqueSources = [...new Set(sources)]
    if (
      !old &&
      [...existing.values()].some(
        (candidate) =>
          candidate.kind === fields.kind &&
          comparableTitle(candidate.title) === comparableTitle(fields.title) &&
          candidate.date === fields.date &&
          candidate.assignee === fields.assignee &&
          candidate.sources.length === uniqueSources.length &&
          uniqueSources.every((id) => candidate.sources.includes(id)),
      )
    )
      continue
    const id = old?.id ?? newId()
    changed.add(id)
    existing.set(id, {
      ...fields,
      id,
      revision: (old?.revision ?? 0) + 1,
      status: cancel ? 'rejected' : 'pending',
      sources: [...new Set([...(old?.sources ?? []), ...sources])],
    })
  }
  if (existing.size > 200) throw Error('候選超出群組快照容量')
  return {
    ...record,
    candidates: [...existing.values()],
    extractionPending: [],
    revision: record.revision + 1,
  }
}

/** A review can be reused only while its revision and every cited source are verifiable. */
export function hasReviewEvidence(record: Conversation, candidate: Candidate) {
  return (
    Number.isSafeInteger(candidate.revision) &&
    candidate.revision > 0 &&
    Array.isArray(candidate.sources) &&
    candidate.sources.length > 0 &&
    candidate.sources.every((id) =>
      record.messages.some((message) => message.id === id && candidateSourceText(message)),
    )
  )
}

/** 同版本的終態操作可安全重試；修改或來源變更後必須以新版本送出。 */
export function decideCandidate(
  record: Conversation,
  intent: {
    candidateId: string
    revision: number
    policyId: string
    decision: 'confirm' | 'reject' | 'edit'
    fields?: CandidateFields
  },
) {
  const candidate = record.candidates?.find((c) => c.id === intent.candidateId)
  if (
    !candidate ||
    !hasReviewEvidence(record, candidate) ||
    record.policy.id !== intent.policyId ||
    awaitingEvidence(record) ||
    candidate.revision !== intent.revision
  )
    return { status: 'conflict' } as const
  const status =
    intent.decision === 'reject'
      ? 'rejected'
      : intent.decision === 'confirm'
        ? 'confirmed'
        : 'pending'
  if (candidate.status !== 'pending')
    return { status: candidate.status === status ? 'ok' : 'conflict' } as const
  if (intent.decision === 'edit' && !intent.fields) return { status: 'invalid' } as const
  const updated: Candidate = {
    ...candidate,
    ...(intent.decision === 'edit' && intent.fields),
    status,
    revision: candidate.revision + (intent.decision === 'edit' ? 1 : 0),
  }
  return {
    status: 'ok',
    record: {
      ...record,
      revision: record.revision + 1,
      candidates: record.candidates!.map((c) => (c.id === updated.id ? updated : c)),
    },
  } as const
}
