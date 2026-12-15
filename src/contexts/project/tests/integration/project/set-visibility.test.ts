import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreProjects } from '../../../../../bootstrap/dependencies/project/firestore/project.server.ts'
import { readPublicProjectSummary } from '../../../application/queries/project/read-public-container.ts'
import { setProjectVisibility } from '../../../application/commands/project/set-visibility.ts'

void test('公開與撤銷只影響容器摘要，過時命令無效', async (t) => {
  const db = firestoreTest(t)
  const store = firestoreProjects(db)
  await db.doc('users/owner').set({ displayName: 'owner' })
  assert.ok(await store.create('owner', 'c', 'title'))
  const read = (location: Parameters<typeof readPublicProjectSummary>[0]) =>
    readPublicProjectSummary(location, ({ ownerId, number }) =>
      store.findByOwnerAndNumber(ownerId, Number(number)),
    )
  const write = store.setVisibility
  const location = { ownerId: 'owner', number: '1' }
  const intent = { subject: 'owner', ownerId: 'owner', id: 'c', visible: true, version: 0 }
  assert.deepEqual(await read(location), { status: 'not-found' })
  assert.equal((await setProjectVisibility('stranger', intent, {}, write)).status, 'forbidden')
  assert.equal((await setProjectVisibility('owner', intent, undefined, write)).status, 'forbidden')
  assert.equal((await setProjectVisibility('owner', intent, {}, write)).status, 'ok')
  assert.equal((await setProjectVisibility('owner', intent, {}, write)).status, 'ok')
  assert.deepEqual(await read(location), { status: 'ok', container: { title: 'title' } })
  assert.deepEqual(await read({ ...location, ownerId: 'other' }), { status: 'not-found' })
  assert.equal(
    (await setProjectVisibility('owner', { ...intent, visible: false, version: 1 }, {}, write))
      .status,
    'ok',
  )
  assert.equal((await setProjectVisibility('owner', intent, {}, write)).status, 'conflict')
  assert.deepEqual(await read(location), { status: 'not-found' })
})
