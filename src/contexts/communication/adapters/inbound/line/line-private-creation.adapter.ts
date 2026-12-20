import { isInputRecord } from '../../../../../core/operation/operation-record.core.ts'
import type {
  CreationInput,
  CreationKind,
  CreationSession,
} from '../../../contracts/channel-public.api.ts'

export const creationCommands = {
  organization: '建立組織',
  team: '建立團隊',
  project: '建立專案',
  repository: '建立儲存庫',
} as const satisfies Record<CreationKind, string>
const buttons = [
  'choose',
  'next',
  'previous',
  'edit',
  'restart',
  'cancel',
  'back',
  'confirm',
] as const

export function creationInput(
  event: Record<string, unknown>,
  reserved: ReadonlySet<string>,
): CreationInput | undefined {
  if (
    event.type === 'postback' &&
    isInputRecord(event.postback) &&
    typeof event.postback.data === 'string'
  ) {
    const match = /^create:([a-zA-Z0-9_-]{1,100}):(\d{1,8}):([a-z]+)(?::(\d{1,6}))?$/.exec(
      event.postback.data,
    )
    if (!match) return
    const action = buttons.find((key) => key === match[3])
    if (!action || (action === 'choose') !== Boolean(match[4])) return
    return {
      action,
      card: { id: match[1], revision: Number(match[2]) },
      ...(Boolean(match[4]) && { index: Number(match[4]) }),
    }
  }
  if (
    event.type !== 'message' ||
    !isInputRecord(event.message) ||
    event.message.type !== 'text' ||
    typeof event.message.text !== 'string'
  )
    return
  const text = event.message.text.trim()
  for (const kind of Object.keys(creationCommands) as Array<CreationKind>) {
    const command = creationCommands[kind]
    if (text === command || text.startsWith(command + ' '))
      return { action: 'start', kind, name: text.slice(command.length).trim() }
  }
  if (text === '取消') return { action: 'cancel' }
  if (text === '重新開始') return { action: 'restart' }
  if (text === '上一步') return { action: 'back' }
  if (text === '修改') return { action: 'edit' }
  if (
    reserved.has(text) ||
    /^(?:建立|註冊|確認|我的群組|我的筆記|記一下|更新筆記|刪除筆記|查詢群組 ID|選擇群組|搜尋|跨群搜尋|綁定 Telegram|解除 Telegram|改用 Telegram|開啟本人通知|關閉本人通知|申請開通|查詢進度)/u.test(
      text,
    )
  )
    return
  return { action: 'name', name: text.replace(/^名稱\s+/u, '') }
}

export function creationReply(state: CreationSession | string) {
  if (typeof state === 'string') return { type: 'text' as const, text: state }
  const { kind, id, revision, step, name, owners, index, page } = state
  const title = creationCommands[kind]
  function button(label: string, action: (typeof buttons)[number], position?: number) {
    const data = [
      'create',
      id,
      revision,
      action,
      ...(position === undefined ? [] : [position]),
    ].join(':')
    return {
      type: 'action' as const,
      action: { type: 'postback' as const, label, data, displayText: label },
    }
  }
  const items = []
  const lines: Array<string> = [title]
  if (step === 'owner') {
    lines.push('請選擇所屬帳戶')
    owners.slice(page * 6, page * 6 + 6).forEach((owner, i) => {
      const offset = page * 6 + i
      lines.push(offset + 1 + ' · ' + owner.label)
      items.push(button('選擇 ' + (offset + 1), 'choose', offset))
    })
    if (page > 0) items.push(button('上一頁', 'previous'))
    if (owners.length > (page + 1) * 6) items.push(button('下一頁', 'next'))
  } else {
    lines.push('所屬帳戶｜' + owners[index].label)
    if (step === 'name') {
      lines.push('請輸入名稱（1 至 120 字）。與指令同名時，請輸入「名稱 空格 名稱內容」。')
      if (owners.length > 1) items.push(button('上一步', 'back'))
    } else {
      lines.push('名稱｜' + name, '確認後才會建立。')
      items.push(button('確認建立', 'confirm'), button('修改名稱', 'edit'))
    }
  }
  items.push(button('重新開始', 'restart'), button('取消建立', 'cancel'))
  if (step === 'confirm')
    return {
      type: 'flex' as const,
      altText: title + '｜請確認建立資料',
      contents: {
        type: 'bubble' as const,
        body: {
          type: 'box' as const,
          layout: 'vertical' as const,
          contents: [
            { type: 'text' as const, text: lines.join('\n'), wrap: true },
            ...items.map(({ action }) => ({ type: 'button' as const, action })),
          ],
        },
      },
    }
  return { type: 'text' as const, text: lines.join('\n'), quickReply: { items } }
}

export function creationGuide(
  guide: (bot: string, event: Record<string, unknown>) => Promise<boolean>,
  reserved: ReadonlySet<string>,
  handle: (request: {
    bot: string
    user: string
    event: string
    time: number
    input: CreationInput
  }) => Promise<CreationSession | string | undefined>,
  reply: (
    token: string,
    message: ReturnType<typeof creationReply>,
    operation: string,
  ) => Promise<void>,
) {
  return async (bot: string, event: Record<string, unknown>) => {
    if (await guide(bot, event)) return true
    const { source, webhookEventId, timestamp, replyToken } = event
    if (
      event.mode !== 'active' ||
      !isInputRecord(source) ||
      source.type !== 'user' ||
      typeof source.userId !== 'string' ||
      !/^U[0-9a-f]{32}$/i.test(source.userId) ||
      typeof timestamp !== 'number' ||
      !Number.isSafeInteger(timestamp) ||
      typeof webhookEventId !== 'string' ||
      !/^[A-Za-z0-9_-]{1,100}$/.test(webhookEventId) ||
      typeof replyToken !== 'string' ||
      !replyToken
    )
      return false
    const input = creationInput(event, reserved)
    if (!input) return false
    const result = await handle({
      bot,
      user: source.userId,
      event: webhookEventId,
      time: timestamp,
      input,
    })
    if (result === undefined) return false
    await reply(replyToken, creationReply(result), 'private-create')
    return true
  }
}
