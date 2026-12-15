import { createRepository } from '../../src/contexts/repository/domain/repository/repository.ts'
import { repositoryEventSubscribers } from '../../src/bootstrap/events/repository-event-bus.server.ts'
import { firestoreEventBus } from '../../src/infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../support/firestore.ts'
import { firestoreIssues } from '../../src/bootstrap/dependencies/repository/firestore/issue.server.ts'
import { firestoreRepositories } from '../../src/bootstrap/dependencies/repository/firestore/repository.server.ts'

void test('Repository 寫入保護歸屬、名稱唯一與庫內資源', async (t) => {
  const db = firestoreTest(t)
  await db.doc('users/owner').set({ displayName: 'owner' })
  const store = firestoreRepositories(db)
  const owner = { id: 'owner', kind: 'User' } as const
  assert.deepEqual(
    await store.create(
      createRepository({ id: 'repo', name: 'Original', owner }, owner.id, Date.now()),
      owner.id,
    ),
    {
      id: 'repo',
      name: 'Original',
    },
  )
  assert.deepEqual(
    await store.create(
      createRepository({ id: 'other', name: 'Taken', owner }, owner.id, Date.now()),
      owner.id,
    ),
    {
      id: 'other',
      name: 'Taken',
    },
  )
  assert.equal(await store.rename('different-owner', 'repo', 'Unauthorized'), false)
  assert.equal(await store.remove('different-owner', 'repo'), false)
  assert.equal(await store.rename(owner.id, 'repo', 'TAKEN'), false)
  assert.equal(await store.rename(owner.id, 'repo', 'Renamed'), true)
  assert.deepEqual(
    (await store.list(owner.id, owner.id)).find((repo) => repo.id === 'repo'),
    { id: 'repo', name: 'Renamed', governanceVersion: 1 },
  )
  await db.doc('issues/issue').set({ repositoryId: 'repo', number: 1, title: 'Existing issue' })
  assert.equal(await store.remove(owner.id, 'repo'), false)
  assert.equal((await store.read('repo'))?.ownerId, owner.id)
  assert.equal(await store.remove(owner.id, 'other'), true)
  assert.equal(await store.read('other'), undefined)
  assert.equal((await db.doc('repositoryVersionControls/other').get()).exists, false)
  assert.equal(
    (await db.doc('repositoryVersionControls/repo').get()).get('branches')[0].headCommitId,
    null,
  )
})

void test('封存使 Repository 唯讀，解除後可寫且過期 Owner 版本無效', async (t) => {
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
      createRepository(
        { id: 'repo', name: 'Existing', owner: { id: ownerId, kind: 'Organization' } },
        subject,
        Date.now(),
      ),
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
    { id: 'repo', name: 'Existing', archived: true, governanceVersion: 1 },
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

void test('指派和提交間撤銷團隊讀權，不得儲存已失去來源資格的使用者', async (t) => {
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

void test('Issue 詳情只讀取指定庫內編號的證據、關係與歷史，清單仍包含所有來源 Issue', async (t) => {
  const db = firestoreTest(t)
  const store = firestoreRepositories(db)
  const owner = { id: 'owner', kind: 'User' } as const
  await db.doc('users/owner').set({ displayName: 'owner' })
  assert.ok(
    await store.create(
      createRepository({ id: 'r', name: 'R', owner }, owner.id, Date.now()),
      owner.id,
    ),
  )
  assert.ok(
    await store.create(
      createRepository({ id: 's', name: 'S', owner }, owner.id, Date.now()),
      owner.id,
    ),
  )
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

void test('未帶 requestId 的建庫請求保留未提交的 main，同名重試不補建收據或第二個庫', async (t) => {
  const db = firestoreTest(t)
  const owner = { id: 'user-a', kind: 'User' } as const
  await db.doc('users/' + owner.id).set({ displayName: 'A' })
  const store = firestoreRepositories(db)
  const create = (id: string) =>
    store.create(createRepository({ id, name: 'Original', owner }, owner.id, 1), owner.id)
  assert.deepEqual(await create('first'), { id: 'first', name: 'Original' })
  assert.equal(await create('retry'), false)
  assert.deepEqual(
    (await db.collection('repositories').get()).docs.map((doc) => doc.id),
    ['first'],
  )
  const versions = await db.collection('repositoryVersionControls').get()
  assert.equal(versions.size, 1)
  assert.equal(versions.docs[0].id, 'first')
  const state = versions.docs[0].data()
  assert.equal(state.defaultBranch, 'main')
  assert.equal(state.branches.length, 1)
  assert.equal(state.branches[0].headCommitId, null)
  assert.deepEqual(state.commits, [])
  assert.equal((await db.collection('repositoryCreationReceipts').get()).size, 0)
})

void test('容器建立意圖與名稱獨立，並行重送、改名、移轉、撤權、刪除均不重建', async (t) => {
  const db = firestoreTest(t)
  const actor = 'a'
  const owner = { id: 'organization:org', kind: 'Organization' } as const
  await Promise.all([
    db.doc('users/a').set({ displayName: 'a' }),
    db.doc('accounts/' + owner.id).set({ version: 1, members: [actor], directOwners: [actor] }),
  ])
  const store = firestoreRepositories(db)
  const create = (id: string, name = 'Original', version = 1, requestId = 'intent') =>
    store.create(
      createRepository({ id, name, owner }, actor, Date.now()),
      actor,
      version,
      requestId,
    )
  const results = await Promise.all([create('first'), create('second')])
  assert.ok(results[0])
  assert.deepEqual(results[0], results[1])
  const original = results[0].id
  assert.equal((await db.collection('repositories').get()).size, 1)
  assert.equal((await db.collection('repositoryVersionControls').get()).size, 1)
  const initialVersion = (await db.doc('repositoryVersionControls/' + original).get()).data()
  assert.equal(initialVersion?.branches.length, 1)
  assert.equal(initialVersion.branches[0].headCommitId, null)
  assert.deepEqual(initialVersion.commits, [])
  assert.equal((await db.collection('repositoryCreationReceipts').get()).size, 1)
  assert.equal(await create('different', 'Different'), false)
  assert.equal(await store.rename(owner.id, original, 'Renamed', 1, 0), true)
  assert.deepEqual(await create('retry'), { id: original, name: 'Renamed' })
  await db
    .doc('accounts/' + owner.id)
    .update({ version: 2, members: ['other'], directOwners: ['other'] })
  assert.equal(await create('revoked'), false)
  await db
    .doc('accounts/' + owner.id)
    .update({ version: 3, members: [actor], directOwners: [actor] })
  const move = {
    repositoryId: original,
    subject: actor,
    sourceOwnerId: owner.id,
    destinationOwnerId: actor,
    requestId: 'move',
    expectedVersion: 1,
  }
  assert.equal(await store.transfer(move, 3, null), true)
  assert.equal(await create('moved', 'Original', 3), false)
  assert.equal(
    await store.transfer(
      {
        ...move,
        requestId: 'back',
        sourceOwnerId: actor,
        destinationOwnerId: owner.id,
        expectedVersion: 2,
      },
      null,
      3,
    ),
    true,
  )
  assert.equal(await create('returned', 'Original', 3), false)
  assert.equal(await store.remove(owner.id, original, 3, 3), true)
  assert.equal(await create('deleted', 'Original', 3), false)
  assert.equal((await db.collection('repositories').get()).size, 0)
  assert.equal((await db.collection('repositoryCreationReceipts').get()).size, 1)
  assert.deepEqual(await create('new', 'Original', 3, 'new-intent'), {
    id: 'new',
    name: 'Original',
  })
})

void test('容器治理版本拒絕過期畫面與並行覆寫，歸屬版本不能替代資源版本', async (t) => {
  const db = firestoreTest(t)
  await db.doc('users/a').set({ displayName: 'a' })
  const store = firestoreRepositories(db)
  assert.ok(
    await store.create(
      createRepository(
        { id: 'r', name: 'Original', owner: { id: 'a', kind: 'User' } },
        'a',
        Date.now(),
      ),
      'a',
    ),
  )
  const results = await Promise.all([
    store.rename('a', 'r', 'First', undefined, 0),
    store.setDescription('a', 'r', 'Second', undefined, 'a', 0),
  ])
  assert.equal(results.filter(Boolean).length, 1)
  const after = await store.read('r')
  assert.equal(after?.governanceVersion, 1)
  assert.equal(
    await store.setAddress('a', 'r', 'Old address', undefined, 'a', null, null, 0),
    false,
  )
  assert.equal(await store.setArchived('a', 'r', true, undefined, 0), false)
  assert.equal(await store.remove('a', 'r', undefined, 0), false)
  assert.deepEqual(await store.read('r'), after)
  assert.equal(await store.setArchived('a', 'r', true, undefined, 1), true)
  assert.equal(await store.setArchived('a', 'r', false, undefined, 1), false)
  assert.equal(await store.setArchived('a', 'r', false, undefined, 2), true)
  assert.equal((await store.read('r'))?.governanceVersion, 3)
})
