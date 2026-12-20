import assert from 'node:assert/strict'
import { test } from 'node:test'
import { meteredResponse } from './openai-metered-execution.server.ts'

await test('no request after reservation rejection and no automatic retry on unknown delivery', async () => {
  const failure = new Error('unavailable')
  let attempts = 0
  const send = () => {
    attempts++
    return Promise.reject<Response>(failure)
  }
  await assert.rejects(
    meteredResponse(() => Promise.reject(failure), 0, send),
    failure,
  )
  assert.equal(attempts, 0)
  const reserve = (maximum: number) => {
    assert.equal(maximum, 328)
    return Promise.resolve(() => Promise.reject(new Error('unexpected settlement')))
  }
  await assert.rejects(meteredResponse(reserve, 2, send), failure)
  assert.equal(attempts, 1)
  const response = Response.json({ usage: { prompt_tokens: -1 } })
  assert.equal(await meteredResponse(reserve, 2, () => Promise.resolve(response)), response)
  assert.equal(response.bodyUsed, false)
})
