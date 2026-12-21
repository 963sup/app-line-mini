import type { Citation } from './channel-conversation-citation.vo.ts'
import type { Candidate } from './channel-conversation-candidate.entity.ts'
import { conversationItem } from './channel-conversation-item.entity.ts'
import type { ResourceScope } from '../../../core/resource/resource-scope.core.ts'

export const conversationMessageLimit = 100

/** 僅接納可在單次 Webhook 生命週期內處理的短附件，串流下載亦執行同一上限。 */
export const conversationMediaByteLimit = 8 * 1024 * 1024
type BlockedMedia = { state: 'blocked'; status: number | string }
export type ConversationMediaResolution = string | null | BlockedMedia
export type ConversationAttachment = 'file' | 'image' | 'pdf' | 'audio'

export type ConversationPolicy = Readonly<{
  id: string
  resource: ResourceScope
  bindingRevision: string
  subject: string
  /** 政策管理者得以已解析的附件回答自身提問；既有政策預設僅供候選使用。 */
  includeMediaInAnswers?: boolean
  memberAnswers?: Array<{ userId: string; name: string }>
  aliases?: Array<{ alias: string; term: string }>
  questionLimit?: number
  semantic?: boolean
  processAttachmentContent?: boolean
  collectAttachmentMetadata?: boolean
  archiveAttachmentsToFiles?: boolean
  candidateTimeZone?: string
  authors: Array<string>
  notice: string
  recording?: { enabled: boolean; at: number; eventId: string; actor: string }
  startedAt: number
  expiresAt: number
}>

export type ConversationEvent = Readonly<{
  id: string
  at: number
}> &
  (
    | {
        kind: 'message' | 'edit'
        author: string
        text: string
        fileSize?: number
        durationMs?: number
        externalContent?: true
        attachment?: ConversationAttachment
      }
    | { kind: 'remove' }
  )

export type ConversationMessage = Readonly<{
  id: string
  at: number
  text: string
  attachment?: ConversationAttachment
  fileSize?: number
  durationMs?: number
  parsed?: { state: 'pending' | 'excluded' } | BlockedMedia | { state: 'ready'; text: string }
  author?: string
  completedAt?: number
  review?: 'pending' | 'confirmed'
}>

/** 只有已完成解析的來源可以當作證據。保留原始文字／名稱以供人工核對。 */
export function candidateSourceText(message: ConversationMessage) {
  if (!message.author || message.review) return
  if (!message.attachment) return message.text
  if (message.parsed?.state === 'ready') return message.parsed.text
}

/** The inbox, decisions and confirmed tools require every cited source from the same snapshot. */
export function resolveReviewEvidence(record: Conversation, candidate: Candidate) {
  if (
    !Number.isSafeInteger(candidate.revision) ||
    candidate.revision <= 0 ||
    !Array.isArray(candidate.sources) ||
    !candidate.sources.length
  )
    return
  const sources = []
  for (const id of candidate.sources) {
    const message = record.messages.find((row) => row.id === id)
    if (!message?.author) return
    const text = candidateSourceText(message)
    if (!text) return
    sources.push({ message, author: message.author, text })
  }
  return sources
}

/** 收到待解析來源後暫停舊版本決策；解析或排除後才可重新把關。 */
export function hasPendingEvidence(record: Conversation) {
  return Boolean(
    record.extractionPending?.length || record.messages.some((m) => m.parsed?.state === 'pending'),
  )
}

/** 只將作者明確送審的訊息放入收集政策管理者的待確認清單。 */
function requestsReview(text: string) {
  return !!conversationItem(text) || /^待確認[：:]\s*\S/u.test(text.trim())
}
export type SummaryTopic = Readonly<{
  title: string
  detail: string
  sources: Array<string>
  quotes?: Array<{ id: string; quote: string }>
  citations?: Array<Citation>
}>
export type ConversationSummary = Readonly<{
  memberSubject?: string
  answerRevision?: number
  range?: { from: number; until: number }
  topics: Array<SummaryTopic>
  covered: Array<string>
}>

export type Conversation = Readonly<{
  privateNote?: string
  noteRevision?: number
  questionCalls?: number
  questionCharacters?: number
  evidenceSequence: number
  policy: ConversationPolicy
  /** 訂閱版本用於拒絕晚到的取消或重送；已準備的推論限同一來源版本。 */
  digestVersion?: number
  digest?: {
    notice: string
    recipient: string
    nextAt: number
    since: number
    cached?: { slot: number; revision: number; summary: ConversationSummary | null }
  }
  revision: number
  messages: Array<ConversationMessage>
  candidates?: Array<Candidate>
  extractionPending?: Array<string>
  summary: ConversationSummary | null
}>

/** Charge once per question attempt. Follow-up generation contributes characters only. */
export function recordQuestionUsage(current: Conversation, characters: number, first: boolean) {
  const calls = current.questionCalls ?? 0
  if (first && calls >= (current.policy.questionLimit ?? 100)) return
  return {
    ...current,
    questionCalls: calls + Number(first),
    questionCharacters: (current.questionCharacters ?? 0) + characters,
  }
}

/** 訊息快照與摘要共同更新，避免刪除或被排除的內容繼續出現在摘要。 */
function collectMessage(state: Conversation, event: ConversationEvent, now: number) {
  const { policy, messages } = state
  if (now >= policy.expiresAt || event.at > now || event.at < policy.startedAt) return state
  const current = messages.find((message) => message.id === event.id)
  if (event.kind !== 'remove' && current && (event.kind === 'message' || event.at <= current.at))
    return state
  if (
    event.kind !== 'remove' &&
    event.attachment &&
    !policy.collectAttachmentMetadata &&
    !policy.archiveAttachmentsToFiles &&
    !policy.processAttachmentContent
  )
    return state
  const accepted =
    event.kind !== 'remove' &&
    (event.kind !== 'edit' || current !== undefined) &&
    (!policy.recording || (policy.recording.enabled && event.at > policy.recording.at)) &&
    policy.authors.includes(event.author) &&
    event.text.trim().length > 0 &&
    event.text.length <= 1000
  if (!accepted) {
    if (event.kind === 'message') return state
    return {
      ...state,
      messages: messages.filter(({ id }) => id !== event.id),
      summary: null,
      revision: state.revision + 1,
    }
  }
  if (!current && messages.length >= conversationMessageLimit) return state
  const parse = !!(event.attachment && policy.processAttachmentContent && policy.candidateTimeZone)
  const excluded =
    event.externalContent ||
    (event.fileSize ?? 0) > conversationMediaByteLimit ||
    (event.attachment === 'file' && !/\.txt$/iu.test(event.text))
  return {
    ...state,
    messages: [
      ...messages.filter(({ id }) => id !== event.id),
      {
        id: event.id,
        at: event.at,
        text: event.text,
        ...(policy.candidateTimeZone && (!event.attachment || parse) && { author: event.author }),
        ...(event.attachment && { attachment: event.attachment }),
        ...(parse && event.fileSize !== undefined && { fileSize: event.fileSize }),
        ...(parse && event.durationMs !== undefined && { durationMs: event.durationMs }),
        ...(parse
          ? {
              parsed: {
                state: excluded ? ('excluded' as const) : ('pending' as const),
              },
            }
          : ((event.attachment && policy.collectAttachmentMetadata) ||
              (!event.attachment && requestsReview(event.text))) && {
              review: 'pending' as const,
            }),
      },
    ],
    summary: current ? null : state.summary,
    revision: state.revision + 1,
  }
}

/** 編輯或收回立即清除依賴舊本文的衍生值，再以仍有效的引用重算。 */
export function collectConversationEvent(
  record: Conversation,
  event: ConversationEvent,
  now: number,
) {
  const next = collectMessage(record, event, now)
  if (next === record || !record.policy.candidateTimeZone) return next
  const affected = (record.candidates ?? []).filter((c) => c.sources.includes(event.id))
  const pending = new Set([
    ...(record.extractionPending ?? []),
    event.id,
    ...affected.flatMap((c) => c.sources),
  ])
  return {
    ...next,
    candidates: next.messages.length
      ? (record.candidates ?? []).filter((c) => !affected.includes(c))
      : [],
    extractionPending: next.messages
      .filter((m) => candidateSourceText(m) && pending.has(m.id))
      .map((m) => m.id),
  }
}

/** An edit replaces evidence even when the platform message ID stays the same. */
export function pendingConversationMedia(
  record: Conversation,
  source: Pick<ConversationMessage, 'id' | 'at'>,
) {
  return record.messages.find(
    (message) =>
      message.id === source.id && message.at === source.at && message.parsed?.state === 'pending',
  )
}

/** Resolves only the authorized, original pending evidence for the current policy. */
export function resolveConversationMedia(
  record: Conversation,
  policyId: string,
  source: Pick<ConversationMessage, 'id' | 'at'>,
  text: ConversationMediaResolution,
) {
  const original = pendingConversationMedia(record, source)
  if (record.policy.id !== policyId || !record.policy.processAttachmentContent || !original)
    return record
  if (typeof text === 'string' && (!text.trim() || text.length > 1000))
    throw Error('解析文字超出來源契約')
  const parsed: ConversationMessage['parsed'] =
    text && typeof text === 'object'
      ? text
      : text
        ? { state: 'ready', text }
        : { state: 'excluded' }
  return {
    ...record,
    revision: record.revision + 1,
    messages: record.messages.map((m) => (m === original ? { ...m, parsed } : m)),
    extractionPending: [
      ...new Set([
        ...(record.extractionPending ?? []),
        ...(typeof text === 'string' && text ? [source.id] : []),
      ]),
    ],
  }
}

/** Review visibility and digest validity are both a function of this single source revision. */
export function conversationWriteState(input: Conversation) {
  const reviewRecipient =
    input.messages.some((message) => message.review === 'pending') ||
    (!hasPendingEvidence(input) &&
      input.candidates?.some((c) => c.status === 'pending' && resolveReviewEvidence(input, c)))
      ? input.policy.subject
      : null
  if (input.digest?.cached && input.digest.cached.revision !== input.revision) {
    const digest = { ...input.digest }
    delete digest.cached
    return { record: { ...input, digest }, reviewRecipient }
  }
  return { record: input, reviewRecipient }
}
