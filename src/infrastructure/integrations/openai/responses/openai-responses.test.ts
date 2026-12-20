import { embed } from '../embeddings/openai-embeddings.server.ts'
import { documentRecognition } from '../files/openai-documents.server.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createStructuredResponse,
  invalidStructuredOutput,
  probeAssistant,
} from './openai-responses.server.ts'

await test('structured responses settle known usage independently of acceptance', async (t) => {
  const env = process.env
  process.env = { ...env, OPENAI_API_KEY: 'synthetic' }
  t.after(() => {
    process.env = env
  })
  let body: unknown
  const events: Array<string> = []
  t.mock.method(globalThis, 'fetch', (url: string, init: RequestInit) => {
    assert.equal(url, 'https://api.openai.com/v1/responses')
    assert.equal(init.redirect, 'error')
    assert(typeof init.body === 'string')
    assert.equal(JSON.parse(init.body).store, false)
    events.push('send')
    return Promise.resolve(Response.json(body))
  })
  const reserve = (max: number) => {
    events.push('reserve ' + max)
    return Promise.resolve((actual: number) => {
      events.push('settle ' + actual)
      return Promise.resolve()
    })
  }
  const run = () => createStructuredResponse('example', 'read', {}, {}, reserve)
  for (const [status, type, text, valid] of [
    ['completed', 'output_text', '{}', true],
    ['completed', 'refusal', '{}', false],
    ['incomplete', 'output_text', '{}', false],
    ['completed', 'output_text', '{', false],
    ['completed', 'output_text', '', false],
  ] as const) {
    events.length = 0
    body = {
      status,
      output: [{ content: [{ type, text }] }],
      usage: { input_tokens: 2, output_tokens: 1 },
    }
    if (valid) assert.deepEqual(await run(), {})
    else await assert.rejects(run, invalidStructuredOutput)
    assert.deepEqual(events, ['reserve 425584', 'send', 'settle 3'])
  }
  events.length = 0
  body = { status: 'completed', output: [] }
  assert.equal(((await probeAssistant(reserve)) as { failure?: string }).failure, 'invalid-output')
  assert.deepEqual(events, ['reserve 512', 'send'])
  const signal = AbortSignal.abort()
  await assert.rejects(
    documentRecognition.recognize(new File([], 'a.pdf'), {
      signal,
      name: 'a',
      schema: {},
      filename: 'a.pdf',
      prompt: 'read',
    }),
    { name: 'AbortError' },
  )
  assert.equal(events.length, 2)
})

await test('vectors preserve input positions and reject inconsistent provider results', async (t) => {
  const env = process.env
  process.env = { ...env, OPENAI_API_KEY: 'synthetic' }
  t.after(() => {
    process.env = env
  })
  const item = (index: number) => ({ index, embedding: Array<number>(512).fill(index) })
  let data = [item(1), item(0)]
  t.mock.method(globalThis, 'fetch', (url: string) => {
    assert.equal(url, 'https://api.openai.com/v1/embeddings')
    return Promise.resolve(Response.json({ model: 'test', data }))
  })
  const run = () => embed('test', ['a', 'b'])
  assert.deepEqual(
    (await run()).map((x) => x[0]),
    [0, 1],
  )
  data = [item(0), item(0)]
  await assert.rejects(run)
  data = [item(0), { index: 1, embedding: [1] }]
  await assert.rejects(run)
  data = [item(0), item(1)]
  await assert.rejects(embed('other', ['a', 'b']))
})
