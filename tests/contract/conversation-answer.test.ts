import assert from 'node:assert/strict'
import test from 'node:test'
import { summarizeWithOpenAI } from '../../src/infrastructure/integrations/openai/conversation-summary.server.ts'

void test('問答使用來源代碼，錯引其他有效訊息的原文也必須拒收', async (t) => {
  const previous = process.env.OPENAI_API_KEY
  process.env.OPENAI_API_KEY = 'synthetic-provider-key'
  t.after(() => {
    if (previous === undefined) delete process.env.OPENAI_API_KEY
    else process.env.OPENAI_API_KEY = previous
  })
  let ref = 's1'
  t.mock.method(globalThis, 'fetch', (_url: unknown, init: RequestInit) =>
    Promise.try(() => {
      const body = JSON.parse(
        typeof init.body === 'string' ? init.body : assert.fail('Expected a JSON string'),
      )
      assert.equal(body.store, false)
      assert.deepEqual(JSON.parse(body.input).messages, [
        { ref: 's1', at: 1, text: '活動改期' },
        { ref: 's2', at: 2, text: '施工期間辦公室暫停開放' },
      ])
      const text = JSON.stringify({
        topics: [{ title: '辦公室公告', detail: '施工', sources: [{ ref, quote: '施工期間' }] }],
      })
      return Response.json({
        status: 'completed',
        output: [{ content: [{ type: 'output_text', text }] }],
      })
    }),
  )
  const input = {
    question: '為何暫停開放？',
    previous: [],
    messages: [
      { id: 'same-suffix', at: 1, text: '活動改期' },
      { id: 'pdf-same-suffix', at: 2, text: '施工期間辦公室暫停開放' },
    ],
  }
  await assert.rejects(summarizeWithOpenAI(input), /問答引文與指定來源不符/)
  ref = 's2'
  const [topic] = await summarizeWithOpenAI(input)
  assert.deepEqual(topic.sources, ['pdf-same-suffix'])
})
