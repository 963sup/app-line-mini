import { createRepository } from '../../../domain/repository/repository.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { transferRepository } from '../../../application/commands/repository/transfer-repository.ts'
import { firestoreRepositories } from '../../../../../bootstrap/dependencies/repository/firestore/repository.server.ts'

void test('Repository 移轉保留來源與收錄，清除導覽與授權，舊意圖不能再次移轉', async (t) => {
  const db = firestoreTest(t)
  const store = firestoreRepositories(db)
  await Promise.all([
    db.doc('users/a').set({ displayName: 'a' }),
    db.doc('accounts/organization:b').set({ version: 2, members: ['a'], directOwners: ['a'] }),
    db.doc('projects/p').set({ ownerId: 'a', number: 1, title: 'P' }),
    db.doc('projects/p/items/pi').set({ kind: 'issue', issueId: 'i' }),
    db.doc('projectRepositoryLinks/pr').set({ projectId: 'p', repositoryId: 'r' }),
    db.doc('issues/i').set({ repositoryId: 'r', number: 1, title: 'I' }),
    db
      .doc('fileRevisions/rev')
      .set({ repositoryId: 'r', fileId: 'doc', version: 1, title: 'D', content: 'Evidence' }),
  ])
  assert.ok(
    await store.create(
      createRepository({ id: 'r', name: 'R', owner: { id: 'a', kind: 'User' } }, 'a', Date.now()),
      'a',
    ),
  )
  assert.ok(
    await store.create(
      createRepository(
        { id: 'collision', name: 'R', owner: { id: 'organization:b', kind: 'Organization' } },
        'a',
        Date.now(),
      ),
      'a',
      2,
    ),
  )
  await db.doc('repositories/r').update({
    visibility: { visible: true, version: 3 },
    teamReads: [{ id: 'team', incarnation: 'old' }],
    directRoles: [{ uid: 'guest', role: 'write' }],
    directReaders: ['summary'],
    accessVersion: 5,
  })
  const intent = {
    repositoryId: 'r',
    subject: 'a',
    sourceOwnerId: 'a',
    destinationOwnerId: 'organization:b',
    requestId: 'request',
  }
  assert.equal((await store.actorAccess('r', 'guest'))?.canWrite, true)
  assert.equal((await store.list('a', 'summary', undefined, 'r'))[0].summaryOnly, true)
  const transfer = store.transfer
  const move = () => transferRepository('a', intent, {}, { version: 2 }, transfer)
  assert.equal((await transferRepository('a', intent, {}, undefined, transfer)).status, 'forbidden')
  assert.equal((await move()).status, 'conflict')
  assert.ok(await store.remove('organization:b', 'collision', 2))
  assert.equal(await transfer(intent, null, 1), false)
  await store.setArchived('a', 'r', true)
  assert.equal((await move()).status, 'conflict')
  await store.setArchived('a', 'r', false)
  assert.deepEqual(
    (await Promise.all([move(), move()])).map((r) => r.status),
    ['ok', 'ok'],
  )
  assert.equal(await store.readableOwner('r', 'a', 'a'), undefined)
  assert.equal(await store.readableOwner('r', 'a', 'organization:b'), 'organization:b')
  const repository = await store.read('r')
  assert.equal(repository?.ownerId, 'organization:b')
  assert.deepEqual(repository.visibility, { visible: false, version: 4 })
  assert.deepEqual(repository.teamReads, [])
  assert.deepEqual(repository.directRoles, [])
  assert.deepEqual(repository.directReaders, [])
  assert.equal(repository.accessVersion, 6)
  assert.equal(await store.actorAccess('r', 'guest'), undefined)
  assert.deepEqual(await store.list('organization:b', 'summary', undefined, 'r'), [])
  assert.equal((await db.collection('projectRepositoryLinks').get()).size, 0)
  for (const source of ['projects/p/items', 'issues', 'fileRevisions', 'repositoryTransfers'])
    assert.equal((await db.collection(source).get()).size, 1)
  assert.equal(await store.remove('organization:b', 'r', 2), false)
  const [returned] = await Promise.all([
    transfer(
      { ...intent, sourceOwnerId: 'organization:b', destinationOwnerId: 'a', requestId: 'back' },
      2,
      null,
    ),
    store.changeTeamRead(
      'organization:b',
      'r',
      2,
      { id: 'late-team', incarnation: 'incarnation' },
      'grant',
    ),
  ])
  assert.ok(returned)
  assert.deepEqual((await store.read('r'))?.teamReads, [])
  assert.equal((await move()).status, 'conflict')
  assert.equal((await store.read('r'))?.ownerId, 'a')
  assert.equal(await transfer({ ...intent, requestId: 'second-move' }, null, 2), true)
  assert.equal((await move()).status, 'conflict')
  assert.equal((await store.read('r'))?.ownerGeneration, 3)

  const empty = { id: 'empty', name: 'Empty', owner: { id: 'a', kind: 'User' } } as const
  assert.ok(await store.create(createRepository(empty, 'a', Date.now()), 'a'))
  await db
    .doc('discussionCategories/unused')
    .set({ repositoryId: 'empty', name: 'C', format: 'open' })
  assert.equal(await store.remove('a', 'empty'), true)
  assert.equal((await db.doc('discussionCategories/unused').get()).exists, false)
  for (const [source, fields] of [
    ['labels', { deleted: false }],
    ['milestones', { state: 'open' }],
    ['fileRevisions', {}],
    ['contentAnnouncements', {}],
    ['financeExpenseClaims', {}],
    ['financeBudgets', {}],
    ['financeDisbursements', {}],
    ['scheduleAppointments', {}],
    ['scheduleCalendarEntries', {}],
    ['contracts', {}],
    ['wikiPages', {}],
  ] as const) {
    assert.ok(await store.create(createRepository(empty, 'a', Date.now()), 'a'))
    const record = db.doc(source + '/dependency')
    await record.set({ repositoryId: 'empty', ...fields })
    assert.equal(await store.remove('a', 'empty'), false, source)
    await record.delete()
    assert.equal(await store.remove('a', 'empty'), true)
  }
  await db
    .doc('repositories/legacy')
    .set({ ownerId: 'a', name: 'Legacy', nameKey: 'legacy', archived: false })
  await db.doc('repositories/legacy/actionRuns/run').set({ status: 'completed' })
  assert.equal(await store.remove('a', 'legacy'), false)
  assert.equal((await db.doc('repositories/legacy/actionRuns/run').get()).exists, true)
})
