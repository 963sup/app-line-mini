/** TXT 只有顯示名稱及當地日期，預覽保留原文，不將暱稱轉為已驗證的 LINE 身分。 */
export function parseChatExport(text: string) {
  const messages: Array<{ date: string; time: string; sender: string; text: string }> = []
  let date = ''
  let current: (typeof messages)[number] | undefined
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)
  // 最後一個分隔符結束上一行；更早的空白行仍屬於訊息。
  if (lines.at(-1) === '') lines.pop()
  for (const line of lines) {
    const header = /^(\d{4})[/.](\d{1,2})[/.](\d{1,2})(?:\s*[（(].*?[）)])?\s*$/.exec(line)
    if (header) {
      const day = header[1] + '-' + header[2].padStart(2, '0') + '-' + header[3].padStart(2, '0')
      const parsed = new Date(day + 'T00:00:00Z')
      date = Number.isFinite(parsed.valueOf()) && parsed.toISOString().startsWith(day) ? day : ''
      current = undefined
      continue
    }
    if (!date) continue
    const message = /^(上午|下午)?\s*(\d{1,2}):(\d{2})\t([^\t]+)\t(.*)$/.exec(line)
    if (message) {
      const [, period, h, m, sender, body] = message
      let hour = Number(h)
      if (Number(m) > 59 || hour > (period ? 12 : 23) || (period && hour === 0)) {
        current = undefined
        continue
      }
      if (period) hour = (hour % 12) + (period === '下午' ? 12 : 0)
      current = { date, time: String(hour).padStart(2, '0') + ':' + m, sender, text: body }
      messages.push(current)
    } else if (current) current.text += '\n' + line
  }
  return messages
}
