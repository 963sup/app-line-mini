import { groupCommandHelp } from './command-help.ts'
import { conversationCommand } from './group-command.ts'
import { isInputRecord } from '../../../core/operation/record.ts'
import type { WebhookBatch } from './payload.ts'

export const identifyGroupCommand = '查詢群組 ID'

export type LineGroupMessage = {
  addressedToBot?: boolean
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
    if (!isInputRecord(source)) continue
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
      isInputRecord(message) &&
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
          addressedToBot: event.addressedToBot === true,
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

/** Route signed group intents. Acknowledgements are public; actual answers only use private delivery. */
export function handleSignedGroupIntents(
  payload: WebhookBatch,
  ports: {
    identify: (userId: string, groupId: string, timestamp: number) => Promise<boolean>
    leave: (groupId: string, timestamp: number) => Promise<void>
    alreadyAccepted: (message: LineGroupMessage) => Promise<boolean>
    conversation: (message: LineGroupMessage, question?: string) => Promise<boolean>
    interaction: (message: LineGroupMessage) => Promise<string | undefined>
    processReply: (id: string) => Promise<unknown>
    reply: (token: string, text: string, operation: string) => Promise<void>
  },
) {
  return handleGroupEvents(payload, identifyGroupCommand, {
    async identify(groupId, userId, timestamp, replyToken) {
      const identified = await ports.identify(userId, groupId, timestamp)
      await ports.reply(
        replyToken,
        identified ? '群組 ID：' + groupId : '請先登入 MINI App，再查詢群組 ID。',
        'identify-group',
      )
    },
    async message(message) {
      const help = groupCommandHelp(message.text, message.addressedToBot)
      if (help) return ports.reply(message.replyToken, help, 'group-command-help')
      const command = conversationCommand(message.text, message.addressedToBot)
      if (command) {
        if (message.userId && (await ports.alreadyAccepted(message))) return
        const accepted = await ports.conversation(message, command.question)
        return ports.reply(
          message.replyToken,
          command.acknowledgement(accepted),
          'conversation-summary',
        )
      }
      const id = await ports.interaction(message)
      if (id) await ports.processReply(id)
    },
    leave: ports.leave,
  })
}
