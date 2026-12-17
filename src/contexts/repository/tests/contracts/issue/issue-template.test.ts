import assert from 'node:assert/strict'
import test from 'node:test'
import { parseRecognizedTemplate } from '../../../contracts/operations/issue/issue-template.input.ts'
import { recognizeIssueTemplateForActor } from '../../../../../bootstrap/operations/repository/issue/recognize-issue-template.server.ts'

void test('工序候選允許未命名，空結果保留人工表單，拒絕多行及超限欄位', () => {
  assert.deepEqual(parseRecognizedTemplate({ name: '', titles: [] }), { status: 'no-procedures' })
  assert.deepEqual(parseRecognizedTemplate({ name: ' ', titles: [' B ', 'A'], extra: true }), {
    status: 'ok',
    template: { name: '', titles: ['B', 'A'] },
  })
  const limit = { name: 'n'.repeat(120), titles: Array<string>(50).fill('a'.repeat(512)) }
  assert.deepEqual(parseRecognizedTemplate(limit), { status: 'ok', template: limit })
  for (const value of [
    null,
    { ...limit, name: limit.name + '!' },
    { ...limit, titles: [...limit.titles, 'b'] },
    ...[' ', 'a\nb', 'a\rb', 'a'.repeat(513), 1].map((title) => ({ name: 'ok', titles: [title] })),
  ])
    assert.throws(() => parseRecognizedTemplate(value), /工序模板辨識結果/)
})

void test('登入主體不符時，在呼叫外部辨識前拒絕', async () => {
  const file = new File(['local'], 'test.pdf', { type: 'application/pdf' })
  assert.deepEqual(
    await recognizeIssueTemplateForActor(
      { subject: 'current' },
      { expectedSubject: 'other', file },
    ),
    { status: 'forbidden' },
  )
})
