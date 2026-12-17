import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreProjects } from '../../../../../bootstrap/dependencies/project/firestore/project.server.ts'
import { setItemArchived } from '../../../application/commands/project-item/set-item-archived.ts'

void test('封存與還原沿用 Item，轉正與解除保護資料歸屬', async (t) => {
  const db = firestoreTest(t)
  const project = db.doc('projects/p')
  const store = firestoreProjects(db)
  await Promise.all([
    db.doc('users/u').set({ displayName: 'u' }),
    project.set({ ownerId: 'u', number: 1, title: 'plan' }),
    project.collection('items').doc('d').set({ kind: 'draft', title: 'one' }),
    project.collection('items').doc('e').set({ kind: 'draft', title: 'two' }),
    db.doc('repositories/r').set({ ownerId: 'u', name: 'repo', nameKey: 'repo', archived: false }),
    db
      .doc('repositories/s')
      .set({ ownerId: 'u', name: 'another', nameKey: 'another', archived: true }),
  ])
  const owner = { ownerId: 'u', ownerVersion: null }
  const set = store.writeItemArchive('u', owner),
    intent = { projectId: 'p', itemId: 'd', archived: true }
  assert.equal((await setItemArchived(intent, false, set)).status, 'forbidden')
  assert.equal(await set({ ...intent, projectId: 'other' }), false)
  assert.deepEqual(await Promise.all([set(intent), set(intent)]), [true, true])
  assert.ok(await store.convertDraft('u', owner, owner)({ ...intent, repositoryId: 'r' }))
  let row = (await store.list('u', 'u'))[0].archivedItems?.find((r) => r.id === 'd')
  assert.ok(row?.kind === 'issue')
  assert.ok(await set({ ...intent, archived: false }))
  row = (await store.list('u', 'u'))[0].items.find((r) => r.id === 'd')
  assert.ok(row?.kind === 'issue')
  assert.ok(await store.issueItems('p', 'u', owner).remove('d'))
  assert.equal(await set(intent), false)
  assert.equal((await project.collection('items').doc('d').get()).exists, false)
  assert.equal((await db.collection('issues').get()).size, 1)
})
