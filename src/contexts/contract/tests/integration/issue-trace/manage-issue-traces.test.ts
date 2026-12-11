import assert from 'node:assert/strict'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import test from 'node:test'
import { firestoreContracts } from '../../../../../bootstrap/dependencies/contract/firestore/contract.server.ts'
import { manageIssueTraces } from '../../../application/commands/issue-trace/manage-issue-traces.ts'
import { readContracts } from '../../../application/queries/contract/read-contracts.ts'

test('同庫追溯、授權、並行重送、封存、解除及基準保留', async (t) => {
  const db = firestoreTest(t)
  await Promise.all([
    db
      .doc('repositories/repo')
      .set({ ownerId: 'owner', name: 'one', nameKey: 'one', archived: false }),
    db
      .doc('repositories/other')
      .set({ ownerId: 'owner', name: 'two', nameKey: 'two', archived: false }),
    db.doc('issues/i').set({ repositoryId: 'repo', number: 1, title: 'work' }),
    db.doc('issues/foreign').set({ repositoryId: 'other', number: 2, title: 'foreign' }),
    db.doc('contracts/contract').set({ repositoryId: 'repo', version: 1, revisionId: 'baseline' }),
    db
      .doc('contractRevisions/baseline')
      .set({ contractId: 'contract', version: 1, baseline: { items: [{ id: 'a' }, { id: 'b' }] } }),
  ])
  const writer = firestoreContracts(db).traceWriter({
    repositoryId: 'repo',
    ownerId: 'owner',
    ownerVersion: null,
    subject: 'owner',
  })
  const add = { contractId: 'contract', itemId: 'a', issueNumber: 1, action: 'link' } as const
  assert.equal((await manageIssueTraces(add, false, writer)).status, 'forbidden')
  assert.equal(await writer({ ...add, issueNumber: 2 }), false)
  assert.equal(await writer({ ...add, itemId: 'other' }), false)
  assert.deepEqual(await Promise.all([writer(add), writer(add)]), [true, true])
  assert.equal(await writer({ ...add, itemId: 'b' }), true)
  const reader = firestoreContracts(db).reader('repo', 'owner')
  const expected = await readContracts('contract', reader)
  assert.ok(expected.status === 'ok' && 'history' in expected)
  assert.equal(expected.traces.length, 2)

  const repository = db.doc('repositories/repo')
  const collaborator = firestoreContracts(db).reader('repo', 'other-actor')
  await repository.update({ directRoles: [{ uid: 'other-actor', role: 'read' }] })
  assert.deepEqual(await readContracts('contract', collaborator), expected)
  await repository.update({ directRoles: [], directReaders: ['other-actor'] })
  assert.deepEqual(await readContracts('contract', collaborator), { status: 'not-found' })
  assert.deepEqual(await readContracts(undefined, collaborator), { status: 'not-found' })

  await db.doc('issues/i').update({ closeReason: 'completed' })
  assert.deepEqual(await readContracts('contract', reader), expected)
  await db.doc('repositories/repo').update({ archived: true })
  assert.equal(await writer({ ...add, action: 'unlink' }), false)
  await db.doc('repositories/repo').update({ archived: false })
  assert.equal(await writer({ ...add, action: 'unlink' }), true)
  assert.deepEqual((await reader.detail('contract'))?.traces, [
    { itemId: 'b', issueId: 'i', issueNumber: 1, title: 'work' },
  ])
})
