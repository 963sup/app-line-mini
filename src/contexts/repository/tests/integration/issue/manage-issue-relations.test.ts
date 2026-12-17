import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreRelations } from '../../../../../bootstrap/dependencies/repository/firestore/relations.server.ts'
import { firestoreIssues } from '../../../../../bootstrap/dependencies/repository/firestore/issue.server.ts'
import { manageIssueRelations } from '../../../application/commands/issue-relation-graph/manage-issue-relations.ts'
import type { RelationIntent } from '../../../application/ports/out/issue-relation-graph/manage-issue-relations.ts'

void test('工作關係拒絕並行循環與多父項，限制深度與廣度並保護撤權', async (t) => {
  const db = firestoreTest(t)
  const account = db.doc('accounts/organization:b')
  await Promise.all([
    account.set({ version: 1, members: ['owner'], directOwners: ['owner'] }),
    db.doc('repositories/ra').set({ ownerId: 'owner', name: 'a', nameKey: 'a', archived: false }),
    db
      .doc('repositories/rb')
      .set({ ownerId: 'organization:b', name: 'b', nameKey: 'b', archived: false }),
    db.doc('issues/a').set({ repositoryId: 'ra', number: 1, title: 'A' }),
    db.doc('issues/b').set({ repositoryId: 'rb', number: 1, title: 'B' }),
    db.doc('repositories/private').set({ ownerId: 'other', archived: false }),
    db.doc('issues/private-parent').set({ repositoryId: 'private', number: 1 }),
    db.doc('issues/c').set({ repositoryId: 'ra', number: 2, title: 'C' }),
  ])
  const store = firestoreRelations(db)
  const crossRepositoryRelations = async () =>
    (
      await firestoreIssues(db).list({
        id: 'ra',
        ownerId: 'owner',
        ownerVersion: null,
        subject: 'owner',
      })
    )
      .flatMap((issue) => issue.relations ?? [])
      .filter((relation) => relation.repositoryId !== 'ra')
  const personal = { ownerId: 'owner', ownerVersion: null },
    org = { ownerId: 'organization:b', ownerVersion: 1 }
  const forward = store('owner', 'ra', personal, org),
    reverse = store('owner', 'rb', org, personal)
  const a: RelationIntent = {
    kind: 'sub-issue',
    action: 'link',
    sourceId: 'a',
    targetNumber: 1,
    targetRepositoryId: 'rb',
  }
  const b: RelationIntent = { ...a, sourceId: 'b', targetRepositoryId: 'ra' }
  assert.equal((await manageIssueRelations(a, true, false, forward)).status, 'forbidden')
  const results = await Promise.all([forward(a), reverse(b)])
  assert.deepEqual(
    results.sort((left, right) => Number(left) - Number(right)),
    [false, true],
  )
  for (const id of ['ra', 'rb']) {
    const signal = await db.doc('repositories/' + id + '/changes/collaboration').get()
    assert.equal(signal.exists, false)
  }
  assert.equal((await db.doc('repositories/private/changes/collaboration').get()).exists, false)
  const outgoing = (await crossRepositoryRelations())[0]
  assert.equal(outgoing.closeReason, undefined)
  await db.doc('issues/b').update({ closeReason: null })
  assert.equal((await crossRepositoryRelations())[0].closeReason, null)
  await db.doc('issues/b').update({ closeReason: 'completed' })
  assert.equal((await crossRepositoryRelations())[0].closeReason, 'completed')
  if (outgoing.incoming) {
    assert.ok(await reverse({ ...b, action: 'unlink' }))
    assert.ok(await forward(a))
  }
  assert.ok(await forward(a))
  assert.equal(await forward({ ...a, sourceId: 'c' }), false)
  const move = store('owner', 'ra', personal, org, personal)
  const reparent = {
    ...a,
    action: 'reparent' as const,
    newParent: { repositoryId: 'ra', number: 2 },
  }
  const parentsOfB = async () =>
    (await db.collection('issueRelations').where('targetId', '==', 'b').get()).docs
      .filter((edge) => edge.get('kind') === 'sub-issue')
      .map((edge) => edge.get('sourceId'))
  const deniedMove = store('owner', 'ra', personal, org, { ownerId: 'other', ownerVersion: null })
  const graph = db.doc('issueGraphVersions/sub-issue')
  const version = (await graph.get()).get('version')
  assert.equal(
    await deniedMove({ ...reparent, newParent: { repositoryId: 'private', number: 1 } }),
    false,
  )
  assert.deepEqual(await parentsOfB(), ['a'])
  assert.equal((await graph.get()).get('version'), version)

  assert.ok(await forward({ ...a, action: 'unlink' }))
  const competing = { ...a, sourceId: 'c' }
  const [linkedA, linkedC] = await Promise.all([forward(a), forward(competing)])
  assert.notEqual(linkedA, linkedC)
  assert.deepEqual(await parentsOfB(), [linkedA ? 'a' : 'c'])
  if (linkedC) {
    assert.ok(await forward({ ...competing, action: 'unlink' }))
    assert.ok(await forward(a))
  }
  const attempts = await Promise.all([move(reparent), move(reparent)])
  assert.deepEqual(
    attempts.sort((left, right) => Number(left) - Number(right)),
    [false, true],
  )
  assert.ok(
    await move({ ...reparent, sourceId: 'c', newParent: { repositoryId: 'ra', number: 1 } }),
  )
  assert.ok(await reverse({ ...b, kind: 'blocks' }))
  assert.equal(await forward({ ...a, kind: 'blocks' }), false)
  const local = store('owner', 'ra', personal, personal)
  assert.equal(await local({ ...a, targetRepositoryId: 'ra', targetNumber: 1 }), false)
  await db.doc('issues/a').update({ closeReason: 'completed' })
  assert.equal((await crossRepositoryRelations()).length, 2)
  await account.update({ version: 2, members: [], directOwners: [] })
  assert.deepEqual(await crossRepositoryRelations(), [])
  assert.equal(await forward({ ...a, action: 'unlink' }), false)
  const batch = db.batch()
  for (let i = 0; i < 110; i++)
    batch.set(db.doc('issues/n' + i), { repositoryId: 'ra', number: i + 3, title: 'n' })
  await batch.commit()
  const connect = (i: number, j: number) =>
    local({ ...a, sourceId: 'n' + i, targetRepositoryId: 'ra', targetNumber: j + 3 })
  for (let i = 0; i < 8; i++) assert.ok(await connect(i, i + 1))
  assert.equal(await connect(8, 9), false)
  for (let i = 10; i < 109; i++) assert.ok(await connect(0, i))
  assert.equal(await connect(0, 109), false)
  assert.ok(await connect(0, 1))
})
