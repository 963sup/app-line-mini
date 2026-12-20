import { isInputRecord } from '../../../../../core/operation/operation-record.core.ts'
import { confirmationReply } from '../messages/line-confirmation.protocol.ts'
import type { messagingApi, webhook } from '@line/bot-sdk'

type Conversation = 'user' | 'group' | 'room'
type LifecycleEvent = Extract<
  webhook.Event['type'],
  | 'follow'
  | 'unfollow'
  | 'join'
  | 'leave'
  | 'memberJoined'
  | 'memberLeft'
  | 'unsend'
  | 'message'
  | 'messageEdited'
  | 'accountLink'
  | 'beacon'
  | 'videoPlayComplete'
>
type EventContext = {
  destination: string
  eventId: string
  conversation: Conversation
  sourceId: string
  subject?: string
  timestamp?: number
}
type InteractionContext = EventContext & {
  type: LifecycleEvent
  messageId?: string
  memberIds?: Array<string>
  detail?: Record<string, unknown>
  readToken?: string
}
type CommandContext = EventContext & {
  type: 'postback'
  params?: Record<string, string>
  subject: string
  conversation: 'user'
}
export type CommandJob =
  | {
      operation: string
      context: CommandContext
      delivery: 'reply' | 'push' | 'none'
      kind?: 'postback'
    }
  | {
      operation: string
      context: InteractionContext
      delivery: 'reply' | 'none'
      reply?: string
      kind: 'event'
    }
export type ChatEntry = {
  inlineReply?: true
  operation?: string
  delivery?: 'reply' | 'push' | 'none'
  messageType?: webhook.MessageContent['type']
  event?: LifecycleEvent
  requiresSubject?: boolean
  onEvent?: (context: InteractionContext) => Promise<void | 'processed' | 'authentication-required'>
  text?: string
  postback?: string
  conversations: ReadonlyArray<Conversation>
  privatePostback?: (subject: string, context: CommandContext) => Promise<string>
  publicReply: string | messagingApi.Message
}
type InboxJob = { inlineReply?: true; readToken?: string } & (
  | { eventId: string; token: string; message: messagingApi.Message; command?: undefined }
  | { eventId: string; token: string | null; command: CommandJob; message?: undefined }
)
export type Batch = { destination: string; jobs: Array<InboxJob>; ignored: number }

function matches(event: Record<string, unknown>, entry: ChatEntry) {
  if (entry.event)
    return (
      event.type === entry.event &&
      (!entry.messageType ||
        (isInputRecord(event.message) && event.message.type === entry.messageType))
    )
  return (
    (entry.text !== undefined &&
      event.type === 'message' &&
      isInputRecord(event.message) &&
      event.message.type === 'text' &&
      event.message.text === entry.text) ||
    (entry.postback !== undefined &&
      event.type === 'postback' &&
      isInputRecord(event.postback) &&
      event.postback.data === entry.postback)
  )
}

export function selectEvents(
  payload: { destination: string; events: ReadonlyArray<Record<string, unknown>> },
  entries: ReadonlyArray<ChatEntry>,
): Batch | null {
  const jobs: Array<InboxJob> = []
  for (const event of payload.events) {
    if (event.mode !== 'active') continue
    const source = event.source
    if (!isInputRecord(source)) continue
    // Keep the first ordinary subscription unless a specific command matches.
    let selected: { entry: ChatEntry; conversation: Conversation } | undefined
    for (const candidate of entries) {
      const conversation = candidate.conversations.find((type) => type === source.type)
      if (!conversation || !matches(event, candidate)) continue
      if (!candidate.event) {
        selected = { entry: candidate, conversation }
        break
      }
      selected ??= { entry: candidate, conversation }
    }
    if (!selected) continue
    const { entry, conversation } = selected
    // Private shortcuts require the same identity and event time as the registration gate.
    if (
      entry.requiresSubject &&
      !entry.event &&
      conversation === 'user' &&
      (typeof source.userId !== 'string' ||
        !/^U[0-9a-f]{32}$/i.test(source.userId) ||
        !Number.isSafeInteger(event.timestamp))
    )
      continue
    const readToken =
      event.type === 'message' &&
      isInputRecord(event.message) &&
      typeof event.message.markAsReadToken === 'string'
        ? event.message.markAsReadToken
        : undefined
    if (entry.event && entry.onEvent && entry.operation) {
      const sourceId = source[{ user: 'userId', group: 'groupId', room: 'roomId' }[conversation]]
      const subject = typeof source.userId === 'string' && source.userId ? source.userId : undefined
      if (!sourceId || typeof sourceId !== 'string' || (entry.requiresSubject && !subject)) continue
      if (typeof event.webhookEventId !== 'string' || !event.webhookEventId) return null
      const context: InteractionContext = {
        destination: payload.destination,
        eventId: event.webhookEventId,
        type: entry.event,
        conversation,
        sourceId,
        subject,
      }
      if (typeof event.timestamp === 'number') context.timestamp = event.timestamp
      const detailKeys: Record<string, string> = {
        message: 'message',
        messageEdited: 'message',
        accountLink: 'link',
        beacon: 'beacon',
        videoPlayComplete: 'videoPlayComplete',
      }
      const detailKey = detailKeys[entry.event]
      if (detailKey) {
        const detail = event[detailKey]
        if (!isInputRecord(detail)) return null
        context.detail = detail
        if (detailKey === 'message') {
          if (typeof detail.id !== 'string') return null
          context.messageId = detail.id
        }
      }
      if (readToken) context.readToken = readToken
      if (entry.event === 'unsend') {
        if (!isInputRecord(event.unsend) || typeof event.unsend.messageId !== 'string') return null
        context.messageId = event.unsend.messageId
      }
      if (entry.event === 'memberJoined' || entry.event === 'memberLeft') {
        const group = event[entry.event === 'memberJoined' ? 'joined' : 'left']
        if (!isInputRecord(group) || !Array.isArray(group.members)) return null
        context.memberIds = group.members
          .filter(isInputRecord)
          .map((member) => member.userId)
          .filter((id): id is string => typeof id === 'string')
      }
      const token =
        entry.delivery === 'reply' && typeof event.replyToken === 'string' && event.replyToken
          ? event.replyToken
          : null
      jobs.push({
        eventId: context.eventId,
        token,
        ...(readToken && { readToken }),
        command: {
          operation: entry.operation,
          kind: 'event',
          context,
          delivery: token ? 'reply' : 'none',
          reply: token && typeof entry.publicReply === 'string' ? entry.publicReply : undefined,
        },
      })
      continue
    }
    const token = event.replyToken
    if (token && typeof token !== 'string') return null
    if (!token && !(entry.privatePostback && event.type === 'postback')) continue
    if (typeof event.webhookEventId !== 'string' || !event.webhookEventId) return null
    const subject = conversation === 'user' && source.userId
    const params = isInputRecord(event.postback) ? event.postback.params : undefined
    if (
      params !== undefined &&
      (!isInputRecord(params) || Object.values(params).some((value) => typeof value !== 'string'))
    )
      return null
    const handler = entry.privatePostback
    const operation = entry.operation ?? entry.postback
    const command: CommandJob | undefined =
      event.type === 'postback' && typeof subject === 'string' && subject && handler && operation
        ? {
            operation,
            delivery:
              entry.delivery === 'push' ? 'push' : token ? (entry.delivery ?? 'reply') : 'none',
            context: {
              subject,
              ...(params ? { params: params as Record<string, string> } : {}),
              sourceId: subject,
              type: 'postback',
              timestamp: typeof event.timestamp === 'number' ? event.timestamp : undefined,
              conversation: 'user',
              eventId: event.webhookEventId,
              destination: payload.destination,
            },
          }
        : undefined
    if (command) {
      jobs.push({
        ...(entry.inlineReply && { inlineReply: true as const }),
        eventId: event.webhookEventId,
        token: command.delivery === 'reply' && typeof token === 'string' ? token : null,
        command,
      })
      continue
    }
    if (typeof token !== 'string' || !token) continue
    const postback = event.type === 'message' && subject && handler ? entry.postback : undefined
    const content: messagingApi.Message =
      typeof entry.publicReply === 'string'
        ? { type: 'text', text: entry.publicReply }
        : entry.publicReply
    const message = postback ? confirmationReply(content, postback) : content
    jobs.push({
      ...(entry.inlineReply && { inlineReply: true as const }),
      ...(readToken && { readToken }),
      eventId: event.webhookEventId,
      token,
      message,
    })
  }
  return { destination: payload.destination, jobs, ignored: payload.events.length - jobs.length }
}
