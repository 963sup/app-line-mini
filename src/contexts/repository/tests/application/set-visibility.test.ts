import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../tests/support/firestore.ts'
import { firestoreRepositories } from '../../adapters/out/firestore-repository.server.ts'
import { execute } from '../../application/commands/set-visibility.ts'

test('公開與撤銷只影響容器摘要，過時命令無效', async (t) => {
  const db = firestoreTest(t)
  await Promise.all([
    db.doc('users/owner').set({ displayName: 'owner' }),
    db.doc('repositories/c').set({ ownerId: 'owner', name: 'title', nameKey: 'title', archived: false }),
  ])
  const store = firestoreRepositories(db)
  const read = ({ ownerId, id }: { ownerId: string; id: string }) => store.publicSummary(ownerId, id),
    write = store.setVisibility,
    location = { ownerId: 'owner', id: 'c' }
  const intent = { subject: 'owner', ownerId: 'owner', id: 'c', visible: true, version: 0 }
  assert.equal(await read(location), undefined)
  assert.equal((await execute('stranger', intent, {}, write)).status, 'forbidden')
  assert.equal((await execute('owner', intent, undefined, write)).status, 'forbidden')
  assert.equal((await execute('owner', intent, {}, write)).status, 'ok')
  assert.equal((await execute('owner', intent, {}, write)).status, 'ok')
  assert.deepEqual(await read(location), { title: 'title' })
  assert.equal(await read({ ...location, ownerId: 'other' }), undefined)
  await db.doc('repositories/c').update({ archived: true })
  assert.equal((await execute('owner', { ...intent, version: 1 }, {}, write)).status, 'conflict')
  assert.equal(
    (await execute('owner', { ...intent, visible: false, version: 1 }, {}, write)).status,
    'ok',
  )
  assert.equal((await execute('owner', intent, {}, write)).status, 'conflict')
  assert.equal(await read(location), undefined)
})
