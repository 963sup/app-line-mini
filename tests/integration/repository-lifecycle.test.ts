import { repositoryEventSubscribers } from '../../src/bootstrap/events/repository-event-bus.server.ts'
import { firestoreEventBus } from '../../src/infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../support/firestore.ts'
import { firestoreIssues } from '../../src/bootstrap/dependencies/repository/firestore/issue.server.ts'
import { firestoreRepositories } from '../../src/bootstrap/dependencies/repository/firestore/repository.server.ts'

test('Repository 寫入保護歸屬、名稱唯一與庫內資源', async (t) => {
  const db = firestoreTest(t)
  await db.doc('users/owner').set({ displayName: 'owner' })
  const store = firestoreRepositories(db)
  const owner = { id: 'owner', kind: 'User' } as const
  assert.equal(await store.create({ id: 'repo', name: 'Original', owner }, owner.id), true)
  assert.equal(await store.create({ id: 'other', name: 'Taken', owner }, owner.id), true)
  assert.equal(await store.rename('different-owner', 'repo', 'Unauthorized'), false)
  assert.equal(await store.remove('different-owner', 'repo'), false)
  assert.equal(await store.rename(owner.id, 'repo', 'TAKEN'), false)
  assert.equal(await store.rename(owner.id, 'repo', 'Renamed'), true)
  assert.deepEqual(
    (await store.list(owner.id, owner.id)).find((repo) => repo.id === 'repo'),
    { id: 'repo', name: 'Renamed' },
  )
  await db.doc('issues/issue').set({ repositoryId: 'repo', number: 1, title: 'Existing issue' })
  assert.equal(await store.remove(owner.id, 'repo'), false)
  assert.equal((await store.read('repo'))?.ownerId, owner.id)
  assert.equal(await store.remove(owner.id, 'other'), true)
  assert.equal(await store.read('other'), undefined)
  assert.equal((await db.doc('repositoryVersionControls/other').get()).exists, false)
  assert.equal((await db.doc('repositoryVersionControls/repo').get()).exists, true)
})

test('封存使 Repository 唯讀，解除後可寫且過期 Owner 版本無效', async (t) => {
  const db = firestoreTest(t)
  const ownerId = 'organization:owner'
  const subject = 'owner'
  await db
    .collection('accounts')
    .doc(ownerId)
    .set({ version: 2, members: [subject], directOwners: [subject] })
  const store = firestoreRepositories(db)
  assert.ok(
    await store.create(
      { id: 'repo', name: 'Existing', owner: { id: ownerId, kind: 'Organization' } },
      subject,
      2,
    ),
  )
  const issues = firestoreIssues(db)
  const scope = { id: 'repo', ownerId, ownerVersion: 2, subject }
  const command = issues.commands(scope, firestoreEventBus(db, repositoryEventSubscribers))
  const original = await command.create('issue', 'Existing issue')
  assert.ok(original)
  assert.equal(await store.setArchived('stranger', 'repo', true), false)
  assert.equal(await store.setArchived(ownerId, 'repo', true, 1), false)
  assert.equal(await store.setArchived(ownerId, 'repo', true, 2), true)
  assert.equal(await store.setArchived(ownerId, 'repo', true, 2), true)
  assert.deepEqual(await store.list(ownerId, subject), [
    { id: 'repo', name: 'Existing', archived: true },
  ])
  assert.deepEqual(await issues.list(scope), [original])
  assert.equal(await store.rename(ownerId, 'repo', 'Rename blocked', 2), false)
  assert.equal(await command.create('new', 'New issue'), undefined)
  assert.deepEqual(await command.create('issue', 'Existing issue'), original)
  const close = { action: 'close', reason: 'completed' } as const
  assert.equal(await command.change(original.id, 1, close), undefined)
  assert.equal(await store.setArchived(ownerId, 'repo', false, 1), false)
  assert.equal(await store.setArchived(ownerId, 'repo', false, 2), true)
  assert.equal(await store.setArchived(ownerId, 'repo', false, 2), true)
  assert.equal((await command.change(original.id, 1, close))?.closeReason, 'completed')
})

test('指派和提交間撤銷團隊讀權，不得儲存已失去來源資格的使用者', async (t) => {
  const db = firestoreTest(t)
  const ownerId = 'organization:o'
  await Promise.all([
    db.doc('users/member').set({ displayName: 'member' }),
    db.doc('accounts/' + ownerId).set({
      version: 1,
      members: ['owner', 'member'],
      directOwners: ['owner'],
      repositoryBasePermission: 'none',
      teams: [{ id: 'team', ownerAccountId: ownerId, members: ['member'] }],
    }),
    db.doc('repositories/r').set({
      ownerId,
      name: 'r',
      nameKey: 'r',
      archived: false,
      teamReads: [{ id: 'team', incarnation: 'team' }],
    }),
    db.doc('issues/i').set({
      repositoryId: 'r',
      version: 1,
      number: 1,
      title: 'i',
      assigneeId: null,
      closeReason: null,
    }),
  ])
  const store = firestoreRepositories(db)
  assert.equal(await store.readableOwner('r', 'member'), ownerId)
  assert.equal(await store.readableOwner('r', 'outsider'), undefined)
  assert.ok(
    await store.changeTeamRead(ownerId, 'r', 1, { id: 'team', incarnation: 'team' }, 'revoke'),
  )
  assert.equal(await store.readableOwner('r', 'member'), undefined)
  const issue = firestoreIssues(db).commands(
    { id: 'r', ownerId, ownerVersion: 1, subject: 'owner' },
    firestoreEventBus(db, repositoryEventSubscribers),
  )
  assert.equal(await issue.change('i', 1, { action: 'assign', assigneeId: 'member' }), undefined)
  assert.equal((await db.doc('issues/i').get()).get('version'), 1)
})

test('Issue 詳情只讀取指定庫內編號的證據、關係與歷史，清單仍包含所有來源 Issue', async (t) => {
  const db = firestoreTest(t)
  const store = firestoreRepositories(db)
  const owner = { id: 'owner', kind: 'User' } as const
  await db.doc('users/owner').set({ displayName: 'owner' })
  assert.ok(await store.create({ id: 'r', name: 'R', owner }, owner.id))
  assert.ok(await store.create({ id: 's', name: 'S', owner }, owner.id))
  const issue = (repositoryId: string, number: number, title: string) => ({
    repositoryId,
    number,
    title,
    version: 1,
    assigneeId: null,
    closeReason: null,
  })
  const scope = { id: 'r', ownerId: owner.id, ownerVersion: null, subject: owner.id }
  await Promise.all([
    db.doc('issues/a').set(issue('r', 1, 'A')),
    db.doc('issues/b').set(issue('r', 2, 'B')),
    db.doc('issues/c').set(issue('s', 1, 'C')),
    db
      .doc('fileRevisions/va')
      .set({ repositoryId: 'r', fileId: 'fa', title: 'Evidence A', version: 1 }),
    db
      .doc('fileRevisions/vb')
      .set({ repositoryId: 'r', fileId: 'fb', title: 'Evidence B', version: 1 }),
    db
      .doc('issueEvidence/ea')
      .set({ repositoryId: 'r', issueId: 'a', fileId: 'fa', revisionId: 'va' }),
    db
      .doc('issueEvidence/eb')
      .set({ repositoryId: 'r', issueId: 'b', fileId: 'fb', revisionId: 'vb' }),
    db.doc('issueRelations/ab').set({
      kind: 'sub-issue',
      sourceId: 'a',
      sourceRepositoryId: 'r',
      targetId: 'b',
      targetRepositoryId: 'r',
    }),
    db.doc('issueRelations/ca').set({
      kind: 'blocks',
      sourceId: 'c',
      sourceRepositoryId: 's',
      targetId: 'a',
      targetRepositoryId: 'r',
    }),
    db.doc('issues/a/comments/one').set({ body: 'A comment', authorId: owner.id, createdAt: 1 }),
    db.doc('issues/b/comments/two').set({ body: 'B comment', authorId: owner.id, createdAt: 2 }),
  ])
  const reader = firestoreIssues(db)
  const listed = await reader.list(scope)
  assert.deepEqual(
    listed.map(({ id }) => id),
    ['b', 'a'],
  )
  assert.deepEqual(
    listed.map(({ evidence }) => evidence?.map(({ revisionId }) => revisionId)),
    [['vb'], ['va']],
  )
  const detail = await reader.list(scope, 1)
  assert.equal(detail.length, 1)
  assert.equal(detail[0].id, 'a')
  assert.deepEqual(detail[0].evidence, listed[1].evidence)
  assert.deepEqual(detail[0].relations, listed[1].relations)
  assert.deepEqual(
    detail[0].comments?.map(({ body }) => body),
    ['A comment'],
  )
  assert.deepEqual(await reader.list(scope, 3), [])
  assert.deepEqual(await reader.list({ ...scope, ownerId: 'wrong' }, 1), [])
  assert.deepEqual(await reader.list({ ...scope, subject: 'outsider' }, 1), [])
  await db.doc('repositories/s').update({ ownerId: 'other' })
  const after = (await reader.list(scope, 1))[0]
  assert.deepEqual(
    after.relations?.map(({ repositoryId, number }) => [repositoryId, number]),
    [['r', 2]],
  )
  assert.deepEqual(after.evidence, detail[0].evidence)
})
