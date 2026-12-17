import assert from 'node:assert/strict'
import test from 'node:test'
import * as v from 'valibot'
import {
  recognizeSteps,
  stepCandidateReader,
} from '../../src/infrastructure/integrations/openai/recognition/work-steps.server.ts'
import { candidates } from '../../src/contexts/repository/contracts/operations/version-control/suggest-steps.contract.ts'

void test('Only one line goes to the provider. Reject incomplete responses, refusals and extra instructions.', async (t) => {
  const previous = process.env.OPENAI_API_KEY
  process.env.OPENAI_API_KEY = 'synthetic-key'
  t.after(() => {
    if (previous === undefined) delete process.env.OPENAI_API_KEY
    else process.env.OPENAI_API_KEY = previous
  })
  const line = 'ACB 搬運定位'
  let status = 'completed'
  let type = 'output_text'
  let calls = 0
  let output: unknown = { kind: 'work', steps: ['搬運', '定位'] }
  t.mock.method(globalThis, 'fetch', (_url: unknown, init: RequestInit) => {
    calls++
    const body = JSON.parse(typeof init.body === 'string' ? init.body : assert.fail())
    assert.equal(body.store, false)
    assert.deepEqual(JSON.parse(body.input), { line })
    assert.equal(body.text.format.strict, true)
    return Promise.resolve(
      Response.json({
        status,
        output: [{ content: [{ type, text: JSON.stringify(output) }] }],
      }),
    )
  })
  const request = () => recognizeSteps(line, candidates.entries.kind.options)
  assert.deepEqual(v.parse(candidates, await request()), { kind: 'work', steps: ['搬運', '定位'] })
  const read = stepCandidateReader(candidates)
  assert.deepEqual(await read(line), { kind: 'work', steps: ['搬運', '定位'] })
  type = 'refusal'
  await assert.rejects(request())
  type = 'output_text'
  status = 'incomplete'
  await assert.rejects(request())
  assert.equal(calls, 4)
  status = 'completed'
  for (const invalid of [
    { kind: 'work', steps: [], action: 'create' },
    { kind: 'work', steps: [''] },
    { kind: 'work', steps: Array(9).fill('move') },
    { kind: 'more', steps: [] },
  ]) {
    assert.equal(v.safeParse(candidates, invalid).success, false)
    output = invalid
    assert.equal(await read(line), undefined)
  }
})
