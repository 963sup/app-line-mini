import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreProjects } from '../../../../../bootstrap/dependencies/project/firestore/project.server.ts'
import { manageRepositoryLinks } from '../../../application/commands/repository-link/manage-repository-links.ts'

void test('導覽連結同 Owner、可重送，解除保留收錄及來源；撤權與封存阻止寫入', async (t) => {
  const db = firestoreTest(t)
  const account = db.doc('accounts/organization:a')
  const store = firestoreProjects(db)
  await Promise.all([
    account.set({ version: 1, members: ['actor'], directOwners: ['actor'] }),
    db.doc('projects/p').set({ ownerId: 'organization:a', number: 1, title: 'plan' }),
    db.doc('projects/q').set({ ownerId: 'other', number: 1, title: 'private' }),
  ])
  await Promise.all([
    db
      .doc('repositories/r')
      .set({ ownerId: 'organization:a', name: 'source', nameKey: 'source', archived: false }),
    db
      .doc('issues/i')
      .set({ repositoryId: 'r', number: 1, title: 'source work', closeReason: null }),
    db.doc('projects/p/items/item').set({ kind: 'issue', issueId: 'i' }),
  ])
  const write = store.writeRepositoryLink('actor', { ownerId: 'organization:a', ownerVersion: 1 })
  const add = { action: 'link', projectId: 'p', repositoryId: 'r' } as const
  const remove = { ...add, action: 'unlink' } as const
  assert.equal((await manageRepositoryLinks(add, false, write)).status, 'forbidden')
  assert.equal(
    (await manageRepositoryLinks({ ...add, projectId: 'q' }, true, write)).status,
    'conflict',
  )
  assert.deepEqual(await Promise.all([write(add), write(add)]), [true, true])
  assert.equal((await store.list('organization:a', 'actor', 1))[0].repositories.length, 1)
  await db
    .doc('repositories/second')
    .set({ ownerId: 'organization:a', name: 'second', archived: false })
  assert.equal(await write({ ...add, repositoryId: 'second' }), true)
  assert.deepEqual(
    (await store.list('organization:a', 'actor', 1))[0].repositories.map((repo) => repo.id).sort(),
    ['r', 'second'],
  )
  await db.doc('repositories/r').update({ archived: true })
  assert.equal(await write(remove), false)
  await db.doc('repositories/r').update({ archived: false })
  await account.update({ version: 2 })
  assert.equal(await write(remove), false)
  assert.equal((await store.list('organization:a', 'actor', 1)).length, 0)
  const current = store.writeRepositoryLink('actor', { ownerId: 'organization:a', ownerVersion: 2 })
  assert.equal(await current(remove), true)
  assert.equal(await current(remove), false)
  assert.deepEqual(
    (await store.list('organization:a', 'actor', 2))[0].repositories.map((repo) => repo.id),
    ['second'],
  )
  assert.equal((await store.list('organization:a', 'actor', 2))[0].items[0]?.id, 'item')
})
