import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../support/firestore.ts'
import { firestoreRepositories } from '../../src/bootstrap/dependencies/repository/firestore/repository.server.ts'
import { firestoreProjects } from '../../src/bootstrap/dependencies/project/firestore/project.server.ts'
import { firestoreRepositoryContentPage } from '../../src/bootstrap/dependencies/repository/firestore/resource-page.server.ts'
import { listGlobalResources } from '../../src/contexts/explore/contracts/application.ts'

test('來源分頁維持現行 Team、摘要、內容與 Owner 授權', async (t) => {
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
        memberships: async () => [
          { id: 'organization:a', name: 'A' },
          { id: 'organization:b', name: 'B' },
        ],
        directlyGrantedRepositories: repositories.listDirectlyAccessible,
        repositories: repositories.summaryPage,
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
