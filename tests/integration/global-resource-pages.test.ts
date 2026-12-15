import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../support/firestore.ts'
import { firestoreRepositories } from '../../src/bootstrap/dependencies/repository/firestore/repository.server.ts'
import { firestoreProjects } from '../../src/bootstrap/dependencies/project/firestore/project.server.ts'
import { firestoreRepositoryContentPage } from '../../src/bootstrap/dependencies/repository/firestore/resource-page.server.ts'
import { listGlobalResources } from '../../src/bootstrap/operations/account/all/directory-page.server.ts'

void test('子團隊繼承祖先庫角色，解除父子關係後清單、分頁與單庫同步撤權', async (t) => {
  const db = firestoreTest(t)
  const repos = firestoreRepositories(db)
  const ownerId = 'organization:ops'
  const account = db.doc('accounts/' + ownerId)
  const root = { id: 'root', ownerAccountId: ownerId, members: [], incarnation: 'v2' }
  const parent = { id: 'parent', ownerAccountId: ownerId, members: [] }
  const child = {
    id: 'child',
    ownerAccountId: ownerId,
    members: ['member'],
    parentTeamId: parent.id,
  }
  const linked = { ...parent, parentTeamId: root.id }
  await account.set({
    version: 1,
    members: ['member', 'owner'],
    directOwners: ['owner'],
    repositoryBasePermission: 'none',
    teams: [root, linked, child],
  })
  const repo = db.doc('repositories/site')
  const grant = { id: root.id, incarnation: 'v2', role: 'write' }
  await repo.set({ ownerId, name: 'Site', teamReads: [grant] })
  const verify = async (allowed: boolean) => {
    const expected = allowed ? [{ id: 'site', name: 'Site' }] : []
    assert.equal((await repos.actorAccess('site', 'member'))?.role, allowed ? 'write' : undefined)
    assert.deepEqual(
      await repos.list(ownerId, 'member', child.id),
      expected.map((row) => ({ ...row, collaborationRole: 'write' })),
    )
    assert.deepEqual(await repos.summaryPage(ownerId, 'member', { limit: 1 }), expected)
  }
  await verify(true)
  assert.deepEqual(await repos.list(ownerId, 'member', root.id), [])
  await repo.update({ teamReads: [{ ...grant, incarnation: 'v1' }] })
  await verify(false)
  await repo.update({ teamReads: [grant] })
  await verify(true)
  for (const [index, teams] of [
    [root, parent, child],
    [root, { ...linked, ownerAccountId: 'organization:other' }, child],
    [{ ...root, parentTeamId: child.id }, linked, child],
  ].entries()) {
    await account.update({ version: index + 2, teams })
    await verify(false)
  }
})

void test('來源分頁維持現行 Team、摘要、內容與 Owner 授權', async (t) => {
  const db = firestoreTest(t)
  const account = db.doc('accounts/organization:a')
  await Promise.all([
    account.set({
      version: 1,
      members: ['admin', 'member'],
      directOwners: ['admin'],
      repositoryBasePermission: 'none',
      teams: [{ id: 'team', ownerAccountId: 'organization:a', members: ['member'] }],
    }),
    db.doc('repositories/a').set({
      ownerId: 'organization:a',
      name: 'Same',
      teamReads: [{ id: 'team', incarnation: 'team' }],
    }),
    db
      .doc('repositories/b')
      .set({ ownerId: 'organization:a', name: 'Same', directReaders: ['member'] }),
    db.doc('repositories/c').set({ ownerId: 'organization:a', name: 'Private' }),
    db.doc('issues/a1').set({ repositoryId: 'a', number: 1, title: 'One', assigneeId: 'member' }),
    db.doc('issues/a2').set({ repositoryId: 'a', number: 2, title: 'Two', assigneeId: 'member' }),
    db
      .doc('issues/a3')
      .set({ repositoryId: 'a', number: 3, title: 'Someone else', assigneeId: 'admin' }),
    db
      .doc('issues/b1')
      .set({ repositoryId: 'b', number: 1, title: 'Hidden', assigneeId: 'member' }),
    db.doc('discussions/d').set({ repositoryId: 'a', number: 1, title: 'Talk' }),
    db.doc('projects/p1').set({ ownerId: 'organization:a', number: 1, title: 'P1' }),
    db.doc('projects/p2').set({ ownerId: 'organization:a', number: 2, title: 'P2' }),
    db
      .doc('accounts/organization:b')
      .set({ version: 1, members: ['admin', 'member'], directOwners: ['admin'] }),
    db.doc('repositories/z').set({ ownerId: 'organization:b', name: 'Same' }),
    db.doc('issues/z1').set({ repositoryId: 'z', number: 1, title: 'Other owner' }),
    db.doc('projects/z').set({ ownerId: 'organization:b', number: 1, title: 'P1' }),
  ])
  const repositories = firestoreRepositories(db)
  const summary = (subject: string, after?: string) =>
    repositories.summaryPage('organization:a', subject, { after, limit: 1 })
  assert.deepEqual(
    (await summary('admin', 'b')).map(({ id }) => id),
    ['c'],
  )
  assert.deepEqual(
    (await summary('member')).map(({ id }) => id),
    ['a'],
  )
  assert.deepEqual(
    (await summary('member', 'a')).map(({ id }) => id),
    ['b'],
  )
  assert.deepEqual(await summary('member', 'b'), [])
  const read = (options: Partial<Parameters<typeof firestoreRepositoryContentPage>[1]> = {}) =>
    firestoreRepositoryContentPage(db, {
      kind: 'issue',
      ownerId: 'organization:a',
      subject: 'member',
      repositoryId: 'a',
      assigned: true,
      limit: 1,
      ...options,
    })
  assert.deepEqual(
    (await read()).map(({ id }) => id),
    ['a1'],
  )
  assert.deepEqual(
    (await read({ after: 'a1' })).map(({ id }) => id),
    ['a2'],
  )
  assert.deepEqual(await read({ after: 'a2' }), [])
  assert.deepEqual(await read({ repositoryId: 'b' }), [])
  assert.deepEqual(
    (await read({ kind: 'discussion', assigned: false })).map(({ id }) => id),
    ['d'],
  )
  const projects = firestoreProjects(db)
  const list = (kind: 'repository' | 'project' | 'issue') =>
    listGlobalResources(
      { subject: 'member', kind },
      {
        memberships: () =>
          Promise.resolve([
            { id: 'organization:a', name: 'A' },
            { id: 'organization:b', name: 'B' },
          ]),
        directlyGrantedRepositories: repositories.listDirectlyAccessible.bind(repositories),
        repositories: repositories.summaryPage.bind(repositories),
        projects: (owner, subject, page) => projects.summaries(owner, subject, page),
        content: (input) => firestoreRepositoryContentPage(db, input),
        onUnavailable: (error) => {
          throw error
        },
      },
    )
  const ids = async (kind: Parameters<typeof list>[0]) => {
    const result = await list(kind)
    assert.equal(result.status, 'ok')
    assert.equal(result.coverage, 'complete')
    return result.items.map(({ id }) => id)
  }
  assert.deepEqual(await ids('repository'), ['a', 'b', 'z'])
  assert.deepEqual(await ids('project'), ['p1', 'p2', 'z'])
  assert.deepEqual(await ids('issue'), ['a1', 'a2', 'a3', 'z1'])
  assert.deepEqual(
    (await projects.summaries('organization:a', 'member', { after: 'p1', limit: 1 })).map(
      ({ id }) => id,
    ),
    ['p2'],
  )
  await account.update({ version: 2, members: ['admin'] })
  assert.deepEqual(await ids('repository'), ['b', 'z'])
  assert.deepEqual(await ids('project'), ['z'])
  assert.deepEqual(await ids('issue'), ['z1'])
  assert.deepEqual(await read({ after: 'a1' }), [])
  assert.deepEqual(
    await projects.summaries('organization:a', 'member', { after: 'p1', limit: 1 }),
    [],
  )
  assert.deepEqual(
    (await summary('member')).map(({ id }) => id),
    ['b'],
  )
  await Promise.all([
    account.update({ version: 3, members: ['admin', 'member'] }),
    db.doc('repositories/a').update({
      directReaders: ['member'],
      directRoles: [{ uid: 'member', role: 'read' }],
      teamReads: [{ id: 'team', incarnation: 'team', role: 'read' }],
    }),
  ])
  const overlapping = await repositories.summaryPage('organization:a', 'member', {
    after: 'a',
    inclusive: true,
    limit: 2,
  })
  assert.deepEqual(
    overlapping.map(({ id }) => id),
    ['a', 'b'],
  )
})

void test('physical document continuation survives empty filtered pages and legacy key lookup', async (t) => {
  const { createHash } = await import('node:crypto')
  const { runFirestoreTransaction } =
    await import('../../src/infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts')
  const { listUserTasks, userTaskStore } =
    await import('../../src/infrastructure/persistence/project/firestore/task.server.ts')
  const { ownerGenerationPage } =
    await import('../../src/infrastructure/persistence/firestore/owner-generation-page.server.ts')
  const db = firestoreTest(t)
  const tasks = db.collection('projectTasks')
  const oldKey = createHash('sha256')
    .update(JSON.stringify(['legacy-user', 'legacy/task']))
    .digest('hex')
  await tasks
    .doc(oldKey)
    .set({ userId: 'legacy-user', value: { id: 'legacy/task', title: 'Legacy' } })
  assert.deepEqual(
    await runFirestoreTransaction(
      db,
      (tx) => userTaskStore(db, tx, 'legacy-user', 'legacy/task').read(),
      { readOnly: true },
    ),
    { id: 'legacy/task', title: 'Legacy' },
  )
  await Promise.all([
    ...Array.from({ length: 25 }, (_, i) =>
      tasks
        .doc('a' + String(i).padStart(2, '0'))
        .set({ userId: 'user', value: { id: 'deleted-' + i, title: 'Deleted', deletedAt: 1 } }),
    ),
    tasks.doc('b').set({ userId: 'user', value: { id: 'b', title: 'Visible' } }),
    tasks.doc('c').set({ userId: 'other', value: { id: 'c', title: 'Private' } }),
    ...Array.from({ length: 26 }, (_, i) =>
      tasks.doc('g' + String(i).padStart(2, '0')).set({
        ownerId: 'owner',
        repositoryId: 'repo',
        ownerGeneration: 2,
        value: { id: 'g' + i, title: 'Generation' },
      }),
    ),
    tasks.doc('g-old').set({
      ownerId: 'owner',
      repositoryId: 'repo',
      ownerGeneration: 1,
      value: { id: 'old', title: 'Old generation' },
    }),
  ])
  const read = (cursor?: string) =>
    runFirestoreTransaction(db, (tx) => listUserTasks(db, tx, 'user', cursor), { readOnly: true })
  const first = await read()
  assert.deepEqual(first, { records: [], nextCursor: 'a24' })
  assert.deepEqual(await read(first.nextCursor), {
    records: [{ id: 'b', title: 'Visible' }],
    nextCursor: null,
  })
  const generation = (cursor?: string) =>
    runFirestoreTransaction(
      db,
      (tx) =>
        ownerGenerationPage(
          tx,
          tasks,
          { ownerId: 'owner', repositoryId: 'repo', ownerGeneration: 2 },
          cursor,
          (doc) => doc.id,
        ),
      { readOnly: true },
    )
  const page = await generation()
  assert.equal(page.records.length, 25)
  assert.equal(page.nextCursor, 'g24')
  assert.deepEqual(await generation(page.nextCursor), { records: ['g25'], nextCursor: null })
})
