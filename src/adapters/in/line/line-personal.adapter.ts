import { groupLookupCommand } from './line-command-help.adapter.ts'
import { isInputRecord } from '../../../core/operation/operation-record.core.ts'
import type { PersonalCommand } from '../../../contexts/communication/contracts/channel-public.api.ts'

function parse(text: string): PersonalCommand | undefined {
  const simple = new Map<string, PersonalCommand['action']>([
    [groupLookupCommand, 'group-id'],
    ['我的群組', 'list'],
    ['我的筆記', 'read'],
    ['刪除筆記', 'delete'],
    ['確認刪除筆記', 'confirm'],
  ])
  const action = simple.get(text)
  if (action) return { action, text: '', indices: [] }
  const select = /^選擇群組\s*([1-9]\d?)$/u.exec(text)
  if (select) return { action: 'select', indices: [Number(select[1]) - 1], text: '' }
  const multi = /^跨群搜尋\s+([1-9]\d?(?:[,，][1-9]\d?){1,3})\s+(.{1,80})$/u.exec(text)
  if (multi)
    return {
      action: 'search',
      indices: [...new Set(multi[1].split(/[,，]/u).map((n) => Number(n) - 1))],
      text: multi[2].trim(),
    }
  const content = /^(記一下|更新筆記|搜尋)\s+([\s\S]{1,1000})$/u.exec(text)
  if (content)
    return {
      action: content[1] === '記一下' ? 'add' : content[1] === '搜尋' ? 'search' : 'update',
      text: content[2].trim(),
      indices: [],
    }
}
export function personalEvent(event: Record<string, unknown>) {
  const { mode, type, source, message, replyToken, webhookEventId, timestamp } = event
  if (
    mode !== 'active' ||
    type !== 'message' ||
    !isInputRecord(source) ||
    source.type !== 'user' ||
    typeof source.userId !== 'string' ||
    !/^U[0-9a-f]{32}$/i.test(source.userId) ||
    !isInputRecord(message) ||
    message.type !== 'text' ||
    typeof message.text !== 'string' ||
    typeof replyToken !== 'string' ||
    !replyToken ||
    typeof webhookEventId !== 'string' ||
    !webhookEventId ||
    typeof timestamp !== 'number' ||
    !Number.isSafeInteger(timestamp)
  )
    return
  const command = parse(message.text.trim())
  if (command)
    return { command, user: source.userId, token: replyToken, at: timestamp, id: webhookEventId }
}
