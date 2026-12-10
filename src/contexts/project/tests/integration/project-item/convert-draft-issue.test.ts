import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreProjects } from '../../../../../bootstrap/dependencies/project/firestore/project.server.ts'
import { convertDraftIssue } from '../../../application/commands/project-item/convert-draft-issue.ts'

test('草稿並行轉正保留 Item，撤銷收錄後重送不會重建', async (t) => {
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
  const owner = { ownerId: 'u', ownerVersion: null },
    convert = store.convertDraft('u', owner, owner)
  const intent = { projectId: 'p', itemId: 'd', repositoryId: 'r' }
  assert.equal((await convertDraftIssue(intent, false, convert)).status, 'forbidden')
  assert.equal(await convert({ ...intent, repositoryId: 's' }), false)
  assert.deepEqual(await Promise.all([convert(intent), convert(intent)]), [true, true])
  const items = (await store.list('u', 'u'))[0].items.filter((row) => row.kind === 'issue')
  assert.equal(items.length, 1)
  assert.equal(items[0].id, 'd')
  assert.equal(items[0].title, 'one')
  assert.deepEqual(
    (await store.list('u', 'u'))[0].items.filter((r) => r.kind === 'draft').map((r) => r.id),
    ['e'],
  )
  await db.doc('repositories/s').update({ archived: false })
  assert.deepEqual(
    (
      await Promise.all(
        ['r', 's'].map((repositoryId) => convert({ ...intent, itemId: 'e', repositoryId })),
      )
    ).sort(),
    [false, true],
  )
  assert.ok(await store.issueItems('p', 'u', owner).remove('d'))
  assert.equal(await convert(intent), false)
  assert.equal((await db.collection('issues').get()).size, 2)
  assert.deepEqual(
    (await store.list('u', 'u'))[0].items.filter((r) => r.kind === 'draft'),
    [],
  )
})
