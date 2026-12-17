import test from 'node:test'
import assert from 'node:assert/strict'
import { adminFirestore } from '../../src/infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { workPreferenceForActor } from '../../src/bootstrap/operations/account/profile/work-preference.server.ts'
import { contract } from '../../src/contexts/iam/contracts/operations/profile/work-preference.contract.ts'
import * as v from 'valibot'

void test('one user preference, explicit revision, generation and authorization checks', async () => {
  const db = adminFirestore(),
    subject = crypto.randomUUID(),
    repositoryId = crypto.randomUUID()
  const user = db.collection('users').doc(subject)
  await user.set({ displayName: 'member' })
  const repo = db.collection('repositories').doc(repositoryId)
  const ownerId = crypto.randomUUID()
  await repo.set({ ownerId, name: 'repo', archived: false, directReaders: [subject] })
  const target = { repositoryId, ownerGeneration: 0 }
  const read = { action: 'read', subject } as const
  const set = { action: 'set', subject, version: 0, target } as const
  const run = async (data: unknown) =>
    v.parse(
      contract.output,
      await workPreferenceForActor({ subject }, v.parse(contract.input, data)),
    )
  assert.deepEqual(await run(read), { status: 'ok', target: null, version: 0, invalidated: false })
  assert.equal((await run({ ...read, subject: ownerId })).status, 'forbidden')
  assert.equal((await run(set)).status, 'forbidden')
  await repo.update({ directRoles: [{ uid: subject, role: 'read' }] })
  assert.deepEqual((await Promise.all([run(set), run(set)])).map((x) => x.status).sort(), [
    'conflict',
    'ok',
  ])
  assert.deepEqual(await run(read), { status: 'ok', version: 1, target, invalidated: false })
  const invalid = { status: 'ok', target: null, version: 1, invalidated: true }
  await repo.update({ archived: true })
  assert.deepEqual(await run(read), invalid)
  await repo.update({ archived: false, directRoles: [] })
  assert.deepEqual(await run(read), invalid)
  await repo.update({ ownerId: subject, ownerGeneration: 1 })
  assert.deepEqual(await run(read), invalid)
  assert.equal((await run({ ...set, version: 1 })).status, 'forbidden')
  assert.deepEqual((await user.get()).get('workPreference'), { version: 1, target })
  assert.deepEqual(await run({ subject, action: 'clear', version: 1 }), {
    status: 'ok',
    target: null,
    version: 2,
    invalidated: false,
  })
  assert.equal((await run(set)).status, 'conflict')
  assert.equal((await user.get()).get('displayName'), 'member')
})
