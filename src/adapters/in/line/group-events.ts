import { groupCommandHelp } from './command-help.ts'
import { conversationCommand } from './group-command.ts'
import { isInputRecord } from '../../../core/operation/record.ts'
import type { WebhookBatch } from './payload.ts'

export function isRecordingCommand(text: unknown) {
  return text === '開始記錄' || text === '停止記錄'
}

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
    leaveUrl: string
    historyUrl: string
    recording: (
      message: LineGroupMessage & { userId: string },
      enabled: boolean,
    ) => Promise<'ok' | 'replay' | 'missing' | 'denied' | 'stale'>
    verify: (destination: string) => Promise<void>
    preference: (input: {
      to: string
      destination: string
      observedAt: number
      enabled: boolean
    }) => Promise<boolean>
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
      const { text, userId, destination, timestamp, replyToken } = message
      if (message.addressedToBot && text === '出勤') {
        return ports.reply(
          replyToken,
          '請登入 MINI App 查看本人出勤紀錄。\n' + ports.historyUrl,
          'attendance-history',
        )
      }
      // Never echo leave details or forward a leave request to natural-language Q&A.
      if (message.addressedToBot && text.startsWith('請假')) {
        return ports.reply(
          replyToken,
          '請在 MINI App 選擇組織儲存庫，填寫請假時段及原因後送審。請勿在群組填寫個人資料。\n' +
            ports.leaveUrl,
          'leave-application',
        )
      }
      if (message.addressedToBot && isRecordingCommand(text)) {
        if (!userId || !Number.isSafeInteger(timestamp)) return
        await ports.verify(destination)
        const enabled = text === '開始記錄'
        const status = await ports.recording({ ...message, userId }, enabled)
        if (status === 'replay') return
        const response =
          status === 'ok'
            ? enabled
              ? '已開始記錄本群已授權成員的新訊息。'
              : '已停止記錄本群新訊息，既有資料依原期限保存。'
            : status === 'missing'
              ? '請管理員先在 MINI App 的 AI 群組助理設定授權名單及保存期限。'
              : status === 'stale'
                ? '此指令已過時，請重新確認記錄狀態。'
                : '無法變更記錄，請管理員確認群組綁定及有效收集政策。'
        return ports.reply(replyToken, response, 'group-recording')
      }
      if (message.addressedToBot && (text === '開啟本人通知' || text === '關閉本人通知')) {
        if (!userId || !Number.isSafeInteger(timestamp)) return
        await ports.verify(destination)
        const enabled = text === '開啟本人通知'
        const ok = await ports.preference({
          to: userId,
          destination,
          observedAt: timestamp,
          enabled,
        })
        return ports.reply(
          replyToken,
          ok
            ? enabled
              ? '已開啟本人 LINE 打卡通知。'
              : '已關閉本人打卡通知。'
            : '無法設定本人通知，請私訊機器人確認帳戶。',
          'activity-preference',
        )
      }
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
