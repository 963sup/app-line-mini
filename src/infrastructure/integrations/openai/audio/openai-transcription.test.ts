import assert from 'node:assert/strict'
import { test } from 'node:test'
import { transcribeAudio } from './openai-transcription.server.ts'

await test('audio distinguishes unsupported input, missing keys, invalid media and transient failures', async (t) => {
  const env = process.env
  process.env = { ...env, OPENAI_API_KEY: '' }
  t.after(() => {
    process.env = env
  })
  const audio = Buffer.from('RIFF0000WAVE')
  let status = 200
  let sends = 0
  t.mock.method(globalThis, 'fetch', (url: string, init: RequestInit) => {
    sends++
    assert.equal(url, 'https://api.openai.com/v1/audio/transcriptions')
    assert(init.body instanceof FormData)
    const file = init.body.get('file')
    assert(file instanceof File)
    assert.equal(file.type, 'audio/wav')
    return Promise.resolve(
      Response.json(status === 200 ? { text: 'ok' } : { error: { code: 'invalid_audio_format' } }, {
        status,
      }),
    )
  })
  assert.equal(await transcribeAudio(Buffer.from('RIFF0000WEBP')), null)
  assert.deepEqual(await transcribeAudio(audio), { missingCredential: true })
  assert.equal(sends, 0)
  process.env.OPENAI_API_KEY = 'synthetic'
  assert.deepEqual(await transcribeAudio(audio), { text: 'ok' })
  status = 422
  assert.equal(await transcribeAudio(audio), null)
  status = 503
  await assert.rejects(transcribeAudio(audio), (e) => e === 503)
  assert.equal(sends, 3)
})
