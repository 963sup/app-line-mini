import assert from 'node:assert/strict'
import { firestoreTest } from '../../../../../tests/support/firestore.ts'
import test from 'node:test'
import { firestoreSearch } from '../../adapters/out/firestore-search.server.ts'
import { execute } from '../../application/queries/search-resources.ts'

test('搜尋依來源權限與名稱範圍讀取。撤權後不揭露標題、數量或位置', async (t) => {
  const db = firestoreTest(t)
  const owner = db.doc('accounts/organization:o')
  await Promise.all([
    owner.set({ version: 1, name: 'Studio North', members: ['member'], directOwners: [] }),
    db.doc('repositories/r').set({ ownerId: 'organization:o', name: 'Search%', nameKey: 'search%', archived: false }),
    db.doc('repositories/own').set({ ownerId: 'member', name: 'Search', nameKey: 'search', archived: false }),
    db.doc('repositories/private').set({ ownerId: 'other', name: 'Search', nameKey: 'search', archived: false }),
    db.doc('projects/p').set({ ownerId: 'organization:o', number: 1, title: 'search plan' }),
    db.doc('projects/secret').set({ ownerId: 'other', number: 1, title: 'search plan' }),
  ])
  const { repositories, projects, accounts } = firestoreSearch(db)
  const lookup = async (term: string, ownerId?: string) =>
    (await execute({ term, subject: 'member', ownerId }, repositories, projects, accounts)).hits
      .map((h) => h.id)
      .sort()
  assert.deepEqual(await lookup('SEARCH'), ['own', 'p', 'r'])
  await db.doc('users/peer').set({ displayName: '林 Alice' })
  assert.deepEqual(await lookup('aLic'), [])
  await db.doc('users/member').set({ displayName: '自己' })
  assert.deepEqual(await lookup('aLic'), ['peer'])
  assert.deepEqual(await lookup('aLic', 'organization:o'), [])
  assert.deepEqual(await lookup('%'), ['r'])
  assert.deepEqual(await lookup('SEARCH', 'other'), [])
  assert.deepEqual(await lookup('SEARCH', 'organization:o'), ['p', 'r'])
  await owner.update({ version: 2, repositoryBasePermission: 'none' })
  assert.deepEqual(await lookup('search', 'organization:o'), ['p'])
  assert.deepEqual(await lookup('studio'), ['organization:o'])
  await owner.update({ version: 3, members: [] })
  assert.deepEqual(await lookup('studio'), [])
  assert.deepEqual(await lookup('search'), ['own'])
})
