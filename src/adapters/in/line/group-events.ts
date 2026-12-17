import { isInputRecord as object } from '../../../core/operation/record.ts'
import type { WebhookBatch } from './payload.ts'

export const identifyGroupCommand = '查詢群組 ID'

export type LineGroupMessage = {
  destination: string
  eventId: string
  groupId: string
  userId: string | undefined
  timestamp: number
  replyToken: string
  text: string
}

export async function handleGroupEvents(
  payload: WebhookBatch,
  identifyCommand: string,
  handlers: {
    identify: (
      groupId: string,
      userId: string,
      timestamp: number,
      replyToken: string,
    ) => Promise<void>
    message?: (message: LineGroupMessage) => Promise<void>
    leave: (groupId: string, timestamp: number) => Promise<void>
  },
) {
  for (const event of payload.events) {
    const source = event.source
    if (!object(source)) continue
    const groupId = source.groupId
    if (
      source.type !== 'group' ||
      typeof groupId !== 'string' ||
      !/^C[0-9a-f]{32}$/i.test(groupId) ||
      typeof event.timestamp !== 'number' ||
      !Number.isFinite(event.timestamp)
    )
      continue
    if (event.type === 'leave') await handlers.leave(groupId, event.timestamp)
    const message = event.message
    if (
      event.mode === 'active' &&
      event.type === 'message' &&
      object(message) &&
      message.type === 'text' &&
      typeof message.text === 'string'
    ) {
      const { replyToken, webhookEventId } = event
      if (typeof replyToken !== 'string' || !replyToken) continue
      const userId =
        typeof source.userId === 'string' && /^U[0-9a-f]{32}$/i.test(source.userId)
          ? source.userId
          : undefined
      const text = message.text.trim()
      if (text === identifyCommand) {
        if (userId) await handlers.identify(groupId, userId, event.timestamp, replyToken)
      } else if (
        typeof webhookEventId === 'string' &&
        webhookEventId &&
        webhookEventId.length <= 128
      ) {
        await handlers.message?.({
          destination: payload.destination,
          eventId: webhookEventId,
          groupId,
          userId,
          timestamp: event.timestamp,
          replyToken,
          text,
        })
      }
    }
  }
}
