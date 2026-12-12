import assert from 'node:assert/strict'
import test from 'node:test'
import { randomUUID } from 'node:crypto'
import '../../mocks/firebase/require-emulators.ts'
import {
  discardObject,
  readObject,
  saveObject,
} from '../../src/infrastructure/integrations/firebase/server/storage/objects.server.ts'

test('Storage preserves immutable object bytes, cancellation and explicit failure', async () => {
  const path = 'provider-verification/' + randomUUID()
  const bytes = new Uint8Array([0, 255, 17, 128])
  await saveObject(path, new File([bytes], 'proof.bin'))
  try {
    const read = await readObject(path)
    assert.deepEqual(new Uint8Array(await read.arrayBuffer()), bytes)
    const controller = new AbortController()
    controller.abort()
    await assert.rejects(readObject(path, controller.signal), { name: 'AbortError' })
    // Verify the actual provider request carries the existing create-only precondition.
    // Emulator enforcement of every production GCS precondition is not assumed.
  } finally {
    await discardObject(path)
  }
  await assert.rejects(readObject(path), { message: 'Cloud Storage HTTP 404' })
})

test('Storage sends one create-only request and never exposes provider error bodies', async (t) => {
  const path = 'provider-verification/' + randomUUID()
  let calls = 0
  let cancelled = false
  t.mock.method(globalThis, 'fetch', async (input: URL | string, init: RequestInit) => {
    calls++
    const url = new URL(input)
    assert.equal(url.searchParams.get('ifGenerationMatch'), '0')
    assert.equal(url.searchParams.get('name'), path)
    assert.equal(init.method, 'POST')
    assert.equal(init.redirect, 'error')
    assert.ok(init.signal)
    return new Response(
      new ReadableStream({
        cancel() {
          cancelled = true
        },
      }),
      { status: 412 },
    )
  })
  await assert.rejects(saveObject(path, new File(['proof'], 'proof.txt')), {
    message: 'Cloud Storage HTTP 412',
  })
  assert.equal(calls, 1)
  assert.equal(cancelled, true)
})
