import assert from 'node:assert/strict'
import test from 'node:test'
import { randomUUID } from 'node:crypto'
import '../../mocks/firebase/require-emulators.ts'
import {
  discardObject,
  readObject,
  saveObject,
} from '../../src/infrastructure/integrations/firebase-admin/storage/objects.server.ts'

void test('Storage preserves immutable object bytes, cancellation and explicit failure', async () => {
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

void test('Storage sends one create-only request and never exposes provider error bodies', async (t) => {
  const path = 'provider-verification/' + randomUUID()
  let calls = 0
  let cancelled = false
  t.mock.method(globalThis, 'fetch', (input: URL | string, init: RequestInit) =>
    Promise.try(() => {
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
    }),
  )
  await assert.rejects(saveObject(path, new File(['proof'], 'proof.txt')), {
    message: 'Cloud Storage HTTP 412',
  })
  assert.equal(calls, 1)
  assert.equal(cancelled, true)
})

void test('Pinned file reads enforce scope, retain bytes on replay and distinguish missing objects from invalid PDFs', async () => {
  const { adminFirestore } =
    await import('../../src/infrastructure/integrations/firebase-admin/firestore/firestore.server.ts')
  const { writeFileForActor } =
    await import('../../src/bootstrap/operations/content/file/write-file.server.ts')
  const { readStoredFile, resolveStoredFile } =
    await import('../../src/bootstrap/operations/content/file/download-file.server.ts')
  const { extractWorkItemsForActor } =
    await import('../../src/bootstrap/operations/content/file/extract-work-items.server.ts')
  const db = adminFirestore()
  const subject = randomUUID(),
    repositoryId = randomUUID()
  const actor = { subject }
  await db.doc('users/' + subject).set({ displayName: subject })
  await db
    .doc('repositories/' + repositoryId)
    .set({ ownerId: subject, name: 'sample', nameKey: 'sample', archived: false })
  const command = {
    action: 'create' as const,
    requestId: randomUUID(),
    repositoryId,
    title: 'source',
    file: new File(['invalid'], 'source.pdf'),
  }
  const result = await writeFileForActor(actor, command)
  assert.equal(result.status, 'ok')
  const { fileId, revisionId } = result
  const locator = { repositoryId, fileId, revisionId }
  const meta = await resolveStoredFile(subject, locator)
  assert.ok(meta)
  const extract = () =>
    extractWorkItemsForActor(actor, {
      subject,
      ownerId: subject,
      repositoryId,
      sources: [{ fileId, revisionId }],
    })
  try {
    assert.deepEqual(await writeFileForActor(actor, command), result)
    assert.equal(await readStoredFile(randomUUID(), locator), undefined)
    assert.equal(await readStoredFile(subject, { ...locator, fileId: 'a'.repeat(64) }), undefined)
    assert.equal(
      await readStoredFile(subject, { ...locator, repositoryId: randomUUID() }),
      undefined,
    )
    assert.equal(
      await readStoredFile(subject, { ...locator, revisionId: 'invalid/path' }),
      undefined,
    )
    const read = await readStoredFile(subject, locator)
    assert.equal(await new Response(read?.body).text(), 'invalid')
    assert.deepEqual(await extract(), { status: 'invalid', sourceIndex: 0 })
    // Simulate a same-size replacement behind the pinned metadata in the isolated emulator.
    await discardObject(meta.path)
    await saveObject(meta.path, new File(['changed'], 'source.pdf'))
    assert.deepEqual(await extract(), { status: 'incomplete-file', sourceIndex: 0 })
  } finally {
    await discardObject(meta.path)
  }
  assert.equal(await readStoredFile(subject, locator), undefined)
  assert.deepEqual(await extract(), { status: 'not-found', sourceIndex: 0 })
})
