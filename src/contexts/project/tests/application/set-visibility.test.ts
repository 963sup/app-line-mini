import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../tests/support/firestore.ts'
import { firestoreProjects } from '../../adapters/out/firestore-project.server.ts'
import { execute } from '../../application/commands/set-visibility.ts'

test('公開與撤銷只影響容器摘要，過時命令無效', async (t) => {
  const db = firestoreTest(t)
  const store = firestoreProjects(db)
  await db.doc('users/owner').set({ displayName: 'owner' })
  assert.ok(await store.create('owner', 'c', 'title'))
  const read = (fields: { ownerId: string; number: string }) => store.publicSummary(fields.ownerId, Number(fields.number)),
    write = store.setVisibility,
    location = { ownerId: 'owner', number: '1' }
  const intent = { subject: 'owner', ownerId: 'owner', id: 'c', visible: true, version: 0 }
  assert.equal(await read(location), undefined)
  assert.equal((await execute('stranger', intent, {}, write)).status, 'forbidden')
  assert.equal((await execute('owner', intent, undefined, write)).status, 'forbidden')
  assert.equal((await execute('owner', intent, {}, write)).status, 'ok')
  assert.equal((await execute('owner', intent, {}, write)).status, 'ok')
  assert.deepEqual(await read(location), { title: 'title' })
  assert.equal(await read({ ...location, ownerId: 'other' }), undefined)
  assert.equal(
    (await execute('owner', { ...intent, visible: false, version: 1 }, {}, write)).status,
    'ok',
  )
  assert.equal((await execute('owner', intent, {}, write)).status, 'conflict')
  assert.equal(await read(location), undefined)
})
