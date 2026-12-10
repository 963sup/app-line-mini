import assert from 'node:assert/strict'
import test from 'node:test'
import { parseChatExport } from '../../src/infrastructure/integrations/line/chat-export.browser.ts'

test('匯入預覽依日期與時間辨識作者、續行，不沿用無效日期', () => {
  const parsed = parseChatExport(
    '標頭\r\n2026/12/09（三）\r\n下午1:05\t王\t第一行\r\n第二行\r\n2026/02/31\r\n15:00\t李\t排除',
  )
  assert.deepEqual(parsed, [
    { date: '2026-12-09', time: '13:05', sender: '王', text: '第一行\n第二行' },
  ])
})

test('保留訊息中的空行，忽略檔尾的單一分隔符', () => {
  for (const separator of ['\n', '\r\n']) {
    const input = ['2026/12/09', '13:05\t王\t第一段', '', '第二段', ''].join(separator)
    assert.equal(parseChatExport(input)[0]?.text, '第一段\n\n第二段')
    assert.equal(parseChatExport(input + separator)[0]?.text, '第一段\n\n第二段\n')
  }
})
