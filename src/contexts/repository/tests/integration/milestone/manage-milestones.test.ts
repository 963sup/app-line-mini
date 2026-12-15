import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreIssues } from '../../../../../bootstrap/dependencies/repository/firestore/issue.server.ts'
import { firestoreClassifications } from '../../../../../bootstrap/dependencies/repository/firestore/classifications.server.ts'
import { manageMilestones } from '../../../application/commands/milestone/manage-milestones.ts'

void test('里程碑授權、穩定編號、替換與並行指派', async (t) => {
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
  const first = crypto.randomUUID(),
    second = crypto.randomUUID()
  const save = firestoreClassifications(db, scope).saveMilestone,
    read = firestoreClassifications(db, { ...scope, subject: 'm' }).listMilestones
  const create = {
    action: 'create' as const,
    id: first,
    title: 'A',
    description: '',
    dueOn: null,
    version: 0,
  }
  assert.equal((await manageMilestones(false, create, save)).status, 'forbidden')
  assert.ok(await save(create))
  assert.ok(await save(create))
  assert.ok(await save({ ...create, id: second, title: 'B' }))
  assert.deepEqual(
    (await read()).map((m) => m.number),
    [1, 2],
  )
  assert.equal(await save({ action: 'assign', id: first, issueId: 'j', previousId: null }), false)
  const assigned = await Promise.all(
    [first, second].map((id) =>
      save({ action: 'assign' as const, id, issueId: 'i', previousId: null }),
    ),
  )
  assert.deepEqual(
    assigned.sort((left, right) => Number(left) - Number(right)),
    [false, true],
  )
  const active = (await read('i')).find((m) => m.assigned)!.id
  const alternate = active === first ? second : first
  assert.ok(await save({ action: 'assign', id: alternate, previousId: active, issueId: 'i' }))
  assert.ok(await save({ action: 'close', id: alternate, version: 1 }))
  assert.equal((await read('i')).find((m) => m.assigned)?.state, 'closed')
  assert.ok(await save({ action: 'reopen', id: alternate, version: 2 }))
  assert.ok(
    await save({ ...create, action: 'edit', id: alternate, version: 3, dueOn: '2027-01-01' }),
  )
  assert.ok(await save({ action: 'delete', version: 4, id: alternate }))
  assert.ok((await read('i')).every((m) => !m.assigned))
  const timeline =
    (await firestoreIssues(db).list({ ...scope, id: 'r', subject: 'm' }, 1))[0]?.timelineEvents ??
    []
  assert.equal(timeline.length, 4)
  assert.equal(timeline.filter((row) => row.type === 'issue.milestoned').length, 2)
  assert.equal(timeline.filter((row) => row.type === 'issue.demilestoned').length, 2)
  assert.ok(timeline.every((row) => row.actorId === 'u'))
  assert.ok(await save({ ...create, id: crypto.randomUUID() }))
  assert.equal((await read()).at(-1)?.number, 3)
  await db.doc('repositories/r').update({ archived: true })
  assert.equal(await save({ action: 'close', id: active, version: 1 }), false)
  await account.update({ version: 2, members: [] })
  assert.deepEqual(await read(), [])
})
