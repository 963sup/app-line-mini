import { groupCommandHelp, workCommands } from './line-command-help.adapter.ts'
import type { GroupAction } from '../../../contracts/channel-public.api.ts'
import { conversationCommand, resolveLineCommand } from './line-group-command.adapter.ts'
import { isInputRecord } from '../../../../../core/operation/operation-record.core.ts'
import type { WebhookBatch } from './line-payload.adapter.ts'

export function isRecordingCommand(text: unknown) {
  return text === '開始記錄' || text === '停止記錄'
}

export function isBindingRequest(text: unknown) {
  return text === '綁定'
}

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

async function handleGroupEvents(
  payload: WebhookBatch,
  handlers: {
    message: (message: LineGroupMessage & { userId: string }) => Promise<void>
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
      !Number.isSafeInteger(event.timestamp) ||
      event.timestamp <= 0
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
      if (!userId) continue
      const text = message.text.trim()
      if (typeof webhookEventId === 'string' && webhookEventId && webhookEventId.length <= 128) {
        await handlers.message({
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
    miniApp: string
    leaveUrl: string
    historyUrl: string
    recording: (
      message: LineGroupMessage & { userId: string },
      enabled: boolean,
    ) => Promise<'ok' | 'replay' | 'missing' | 'denied' | 'stale'>
    verify: (destination: string) => Promise<void>
    access: (message: LineGroupMessage & { userId: string }) => Promise<ReadonlySet<GroupAction>>
    alreadyAccepted: (message: LineGroupMessage) => Promise<boolean>
    conversation: (message: LineGroupMessage, question?: string) => Promise<boolean>
    interaction: (message: LineGroupMessage) => Promise<string | undefined>
    processReply: (id: string) => Promise<unknown>
    reply: (token: string, text: string, operation: string) => Promise<void>
  },
) {
  return handleGroupEvents(payload, {
    async message(message) {
      const { text, userId, destination, timestamp, replyToken } = message
      if (!message.addressedToBot || !text) return
      await ports.verify(destination)
      if (isBindingRequest(text)) {
        const identified = await ports.identify(userId, message.groupId, timestamp)
        await ports.reply(
          replyToken,
          identified
            ? '請本人於 10 分鐘內開啟 MINI App，選擇專案或儲存庫並確認綁定。\n' +
                ports.miniApp +
                '/home?line=bind&groupId=' +
                message.groupId
            : '請先私訊機器人完成註冊。',
          'group-bind',
        )
        return
      }

      const grants = await ports.access(message)
      if (text === '指令') {
        const help = groupCommandHelp(text, true, grants)
        if (help) await ports.reply(replyToken, help, 'group-command-help')
        return
      }
      const step = workCommands.get(text)
      if (step) {
        if (!grants.has(step)) return
        await ports.reply(
          replyToken,
          '請登入 MINI App 選取綁定資源，確認「' +
            text +
            '」。請勿將工作內容貼到群組。\n' +
            ports.miniApp +
            '/home?line=' +
            step +
            '&groupId=' +
            message.groupId,
          'group-work-' + step,
        )
        return
      }
      if (text === '出勤') {
        if (!grants.has('attendance')) return
        await ports.reply(
          replyToken,
          '請登入 MINI App 查看本人出勤紀錄。\n' + ports.historyUrl,
          'attendance-history',
        )
        return
      }
      // Never echo leave details or forward a leave request to natural-language Q&A.
      if (text.startsWith('請假')) {
        if (!grants.has('attendance')) return
        await ports.reply(
          replyToken,
          '請在 MINI App 選擇組織儲存庫，填寫請假時段及原因後送審。請勿在群組填寫個人資料。\n' +
            ports.leaveUrl,
          'leave-application',
        )
        return
      }
      if (isRecordingCommand(text)) {
        if (!grants.has('recording')) return
        const enabled = text === '開始記錄'
        const status = await ports.recording(message, enabled)
        if (status !== 'ok') return
        const response = enabled
          ? '已開始記錄本群已授權成員的新訊息。'
          : '已停止記錄本群新訊息，既有資料依原期限保存。'
        await ports.reply(replyToken, response, 'group-recording')
        return
      }
      const command = conversationCommand(message.text, message.addressedToBot)
      if (command) {
        if (!grants.has(command.question ? 'question' : 'summary')) return
        if (await ports.alreadyAccepted(message)) return
        const accepted = await ports.conversation(message, command.question)
        if (!accepted) return
        await ports.reply(message.replyToken, command.acknowledgement, 'conversation-summary')
        return
      }
      if (!grants.has('attendance') || !resolveLineCommand(text)) return
      const id = await ports.interaction(message)
      if (id) await ports.processReply(id)
    },
    leave: ports.leave,
  })
}
