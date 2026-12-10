export type ConversationItem =
  | { kind: 'task' | 'announcement'; title: string }
  | { kind: 'event' | 'reminder'; title: string; date: string }
  | { kind: 'attachment'; format: 'file' | 'image' | 'pdf' | 'audio'; title: string }
  | { kind: 'expense'; title: string; currency: string; amount: string }

/** 只接受作者明示的語意。日期與金額缺漏時不推測，避免送審錯誤的行程與帳目。 */
export function conversationItem(text: string): ConversationItem | undefined {
  const prefix = /^(待辦|公告|行程|提醒|報帳)[：:]\s*(\S[\s\S]*)$/u.exec(text.trim())
  if (!prefix) return
  const [, label, value] = prefix
  if (label === '待辦' || label === '公告')
    return { kind: label === '待辦' ? 'task' : 'announcement', title: value }
  if (label === '報帳') {
    const amount = /^(TWD|USD|JPY)\s+([1-9]\d{0,8}|0)(\.\d{1,2})?\s+(\S[\s\S]*)$/u.exec(value)
    if (!amount) return
    const decimal = amount[2] + (amount[3] ?? '')
    if (Number(decimal) <= 0 || (amount[1] === 'JPY' && amount[3])) return
    return { kind: 'expense', currency: amount[1], amount: decimal, title: amount[4] }
  }
  const dated = /^(\d{4}-\d{2}-\d{2})\s+(\S[\s\S]*)$/u.exec(value)
  if (!dated) return
  const parsed = new Date(dated[1] + 'T00:00:00Z')
  if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== dated[1]) return
  return { kind: label === '行程' ? 'event' : 'reminder', date: dated[1], title: dated[2] }
}
