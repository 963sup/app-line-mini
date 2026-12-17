import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreRepositories } from '../../../../../bootstrap/dependencies/repository/firestore/repository.server.ts'
import { readPublicRepositorySummary } from '../../../application/queries/repository/read-public-container.ts'
import { setRepositoryVisibility } from '../../../application/commands/repository/set-visibility.ts'

void test('公開與撤銷只影響容器摘要，過時命令無效', async (t) => {
  const db = firestoreTest(t)
  await Promise.all([
    db.doc('users/owner').set({ displayName: 'owner' }),
    db
      .doc('repositories/c')
      .set({ ownerId: 'owner', name: 'title', nameKey: 'title', archived: false }),
  ])
  const store = firestoreRepositories(db)
  const read = (location: Parameters<typeof readPublicRepositorySummary>[0]) =>
    readPublicRepositorySummary(location, ({ id }) => store.publicSummarySource(id))
  const write = store.setVisibility
  const location = { ownerId: 'owner', id: 'c' }
  const intent = { subject: 'owner', ownerId: 'owner', id: 'c', visible: true, version: 0 }
  assert.deepEqual(await read(location), { status: 'not-found' })
  assert.equal((await setRepositoryVisibility('stranger', intent, {}, write)).status, 'forbidden')
  assert.equal(
    (await setRepositoryVisibility('owner', intent, undefined, write)).status,
    'forbidden',
  )
  assert.equal((await setRepositoryVisibility('owner', intent, {}, write)).status, 'ok')
  assert.equal((await setRepositoryVisibility('owner', intent, {}, write)).status, 'ok')
  assert.deepEqual(await read(location), { status: 'ok', container: { title: 'title' } })
  assert.deepEqual(await read({ ...location, ownerId: 'other' }), { status: 'not-found' })
  await db.doc('repositories/c').update({ archived: true })
  assert.equal(
    (await setRepositoryVisibility('owner', { ...intent, version: 1 }, {}, write)).status,
    'conflict',
  )
  assert.equal(
    (await setRepositoryVisibility('owner', { ...intent, visible: false, version: 1 }, {}, write))
      .status,
    'ok',
  )
  assert.equal((await setRepositoryVisibility('owner', intent, {}, write)).status, 'conflict')
  assert.deepEqual(await read(location), { status: 'not-found' })
})
