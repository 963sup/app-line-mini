import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../support/firestore.ts'
import { writeContract } from '../../src/contexts/contract/application/commands/contract/write-contract.ts'
import { firestoreContracts } from '../../src/bootstrap/dependencies/contract/firestore/contract.server.ts'
import { firestoreDiscussions } from '../../src/bootstrap/dependencies/repository/firestore/discussions.server.ts'
import { firestoreIssues } from '../../src/bootstrap/dependencies/repository/firestore/issue.server.ts'
import { firestoreEventBus } from '../../src/infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts'
import { repositoryEventSubscribers } from '../../src/bootstrap/events/repository-event-bus.server.ts'

test('討論轉為工作、採納與關閉，以及 Issue 留言與完成，保留已追溯的履約基準', async (t) => {
  const db = firestoreTest(t)
  const scope = { repositoryId: 'r', ownerId: 'owner', ownerVersion: null, subject: 'owner' }
  await db.doc('repositories/r').set({ ownerId: 'owner', name: 'Repo', archived: false })
  await db
    .doc('fileRevisions/v1')
    .set({ repositoryId: 'r', fileId: 'file', version: 1, title: 'Agreement', body: 'Signed' })
  const contracts = firestoreContracts(db)
  const contract = await writeContract(
    {
      requestId: 'contract',
      title: 'Signed',
      parties: ['A', 'B'],
      terms: 'Terms',
      items: [
        {
          name: 'Deliverable',
          quantity: '2',
          unit: 'pcs',
          priceMinor: 12345,
          currency: 'USD',
          delivery: 'Delivery',
          acceptance: 'Inspect',
        },
      ],
      evidence: { fileId: 'file', revisionId: 'v1' },
    },
    true,
    contracts.writer(scope),
  )
  assert.equal(contract.status, 'ok')
  const read = contracts.reader('r', 'owner')
  const initial = await read.detail(contract.contractId)
  assert.ok(initial)
  const item = initial.history[0]!.baseline.items[0]!
  const { submit, reader } = firestoreDiscussions(db, scope)
  assert.ok(
    await submit({ action: 'create-category', id: 'cat', format: 'question', name: 'Questions' }),
  )
  assert.ok(
    await submit({ action: 'start', id: 'd', categoryId: 'cat', title: 'Work', body: 'Describe' }),
  )
  assert.ok(await submit({ action: 'create-issue', discussionId: 'd', id: 'request' }))
  const [issueNumber] = (await reader.detail(1))!.issueNumbers
  assert.ok(
    await contracts.traceWriter(scope)({
      action: 'link',
      contractId: contract.contractId,
      itemId: item.id,
      issueNumber: issueNumber!,
    }),
  )
  const detail = await read.detail(contract.contractId)
  assert.ok(detail)
  const { traces } = detail
  assert.equal(traces.length, 1)
  const issueId = traces[0]!.issueId
  const contractDocument = db.doc('contracts/' + contract.contractId)
  const before = (await contractDocument.get()).data()
  const issues = firestoreIssues(db)
  const issueScope = { ...scope, id: 'r' }
  const store = issues.commands(issueScope, firestoreEventBus(db, repositoryEventSubscribers))
  assert.ok(await submit({ action: 'comment', discussionId: 'd', id: 'c', body: 'Answer' }))
  assert.ok(await submit({ action: 'answer', discussionId: 'd', commentId: 'c', version: 1 }))
  assert.ok(await submit({ action: 'close', discussionId: 'd', version: 2 }))
  assert.ok(await store.comment(issueId, 'comment', 'Working'))
  assert.ok(await store.comment(issueId, 'comment', 'Working'))
  assert.equal(await store.comment(issueId, 'comment', 'Different'), undefined)
  const [issue] = await issues.list(issueScope, issueNumber)
  assert.equal(issue?.comments?.length, 1)
  const original = issue!.comments![0]!
  const edit = {
    action: 'edit-comment' as const,
    commentId: original.id,
    expectedVersion: 1,
    body: 'Revised',
  }
  await db.doc('repositories/r').update({ directRoles: [{ uid: 'other', role: 'read' }] })
  const other = issues.commands({ ...issueScope, subject: 'other' }, firestoreEventBus(db, []))
  assert.equal(await other.reviseComment(issueId, edit), undefined)
  assert.equal((await issues.list(issueScope, issueNumber))[0]?.comments?.[0]?.body, 'Working')
  const pair = await Promise.all([
    store.reviseComment(issueId, edit),
    store.reviseComment(issueId, { ...edit, body: 'Competing' }),
  ])
  assert.equal(pair.filter(Boolean).length, 1)
  const revised = (await issues.list(issueScope, issueNumber))[0]!.comments![0]!
  assert.equal(revised.version, 2)
  assert.equal(revised.createdAt, original.createdAt)
  assert.equal(await store.reviseComment(issueId, edit), undefined)
  assert.ok(await store.comment(issueId, 'comment', 'Working'))
  assert.equal((await issues.list(issueScope, issueNumber))[0]!.comments![0]!.body, revised.body)
  assert.ok(
    await store.reviseComment(issueId, {
      action: 'delete-comment',
      commentId: original.id,
      expectedVersion: 2,
    }),
  )
  assert.equal(await store.comment(issueId, 'comment', 'Working'), undefined)
  const deleted = (await issues.list(issueScope, issueNumber))[0]!.comments![0]!
  assert.equal(deleted.deleted, true)
  assert.equal(deleted.body, '')
  assert.equal(deleted.version, 3)
  await db.doc('repositories/r').update({ archived: true })
  assert.equal(await store.reviseComment(issueId, { ...edit, expectedVersion: 3 }), undefined)
  await db.doc('repositories/r').update({ archived: false })
  assert.equal(issue?.closeReason, null)
  assert.ok(await store.change(issueId, 1, { action: 'close', reason: 'completed' }))
  assert.deepEqual(await read.detail(contract.contractId), detail)
  assert.deepEqual((await contractDocument.get()).data(), before)
})
