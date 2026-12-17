import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreIssues } from '../../../../../bootstrap/dependencies/repository/firestore/issue.server.ts'
import { firestoreClassifications } from '../../../../../bootstrap/dependencies/repository/firestore/classifications.server.ts'
import { manageLabels } from '../../../application/commands/label/manage-labels.ts'

void test('標籤改名保留指派，刪除與撤權後無投影', async (t) => {
  const db = firestoreTest(t)
  const account = db.doc('accounts/organization:a')
  const scope = { repositoryId: 'r', ownerId: 'organization:a', subject: 'u', ownerVersion: 1 }
  await Promise.all([
    account.set({ version: 1, members: ['u', 'm'], directOwners: ['u'] }),
    db
      .doc('repositories/r')
      .set({ ownerId: 'organization:a', name: 'r', nameKey: 'r', archived: false }),
  ])
  await Promise.all([
    db.doc('repositories/s').set({ ownerId: 'u', name: 's', nameKey: 's', archived: false }),
    db.doc('issues/i').set({ repositoryId: 'r', number: 1, title: 'x' }),
    db.doc('issues/j').set({ repositoryId: 's', number: 1, title: 'y' }),
  ])
  const id = crypto.randomUUID(),
    save = firestoreClassifications(db, scope).saveLabel,
    read = firestoreClassifications(db, { ...scope, subject: 'm' }).listLabels
  const create = {
    action: 'create' as const,
    id,
    version: 0,
    name: 'Bug',
    color: 'abcdef',
    description: '',
  }
  assert.equal((await manageLabels(false, create, save)).status, 'forbidden')
  assert.ok(await save(create))
  assert.ok(await save(create))
  assert.equal(await save({ ...create, name: 'bug', id: crypto.randomUUID() }), false)
  assert.equal(await save({ action: 'assign', id, target: { kind: 'issue', id: 'j' } }), false)
  assert.ok(await save({ action: 'assign', id, target: { kind: 'issue', id: 'i' } }))
  assert.ok(await save({ action: 'assign', id, target: { kind: 'issue', id: 'i' } }))
  assert.ok(await save({ ...create, action: 'edit', version: 1, name: 'Problem' }))
  assert.equal((await read({ kind: 'issue', id: 'i' }))[0]?.assigned, true)
  assert.equal((await read({ kind: 'issue', id: 'i' }))[0]?.name, 'Problem')
  assert.ok(await save({ action: 'unassign', id, target: { kind: 'issue', id: 'i' } }))
  assert.equal((await read({ kind: 'issue', id: 'i' }))[0]?.assigned, false)
  assert.ok(await save({ action: 'assign', id, target: { kind: 'issue', id: 'i' } }))
  assert.deepEqual(
    (
      await Promise.all([
        save({ action: 'delete', id, version: 2 }),
        save({ action: 'delete', id, version: 2 }),
      ])
    ).sort((left, right) => Number(left) - Number(right)),
    [false, true],
  )
  assert.deepEqual(await read({ kind: 'issue', id: 'i' }), [])
  const timeline =
    (await firestoreIssues(db).list({ ...scope, id: 'r', subject: 'm' }, 1))[0]?.timelineEvents ??
    []
  assert.equal(timeline.length, 4)
  assert.equal(timeline.filter((row) => row.type === 'issue.labeled').length, 2)
  assert.equal(timeline.filter((row) => row.type === 'issue.unlabeled').length, 2)
  assert.ok(timeline.some((row) => row.type === 'issue.labeled' && row.labelName === 'Bug'))
  assert.ok(timeline.some((row) => row.type === 'issue.unlabeled' && row.labelName === 'Problem'))
  assert.ok(timeline.every((row) => row.actorId === 'u'))
  assert.equal(await save(create), false)
  assert.ok(await save({ ...create, id: crypto.randomUUID() }))
  await db.doc('repositories/r').update({ archived: true })
  assert.equal(await save({ ...create, id: crypto.randomUUID(), name: 'Archived' }), false)
  await account.update({ version: 2, members: [] })
  assert.deepEqual(await read(), [])
})
