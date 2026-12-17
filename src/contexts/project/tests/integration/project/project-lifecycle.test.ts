import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreProjects } from '../../../../../bootstrap/dependencies/project/firestore/project.server.ts'

void test('關閉與重開保留來源與編號，拒絕舊版本、錯誤範圍及已撤銷資格', async (t) => {
  const db = firestoreTest(t)
  const account = db.doc('accounts/organization:a')
  const store = firestoreProjects(db)
  await Promise.all([
    account.set({ version: 1, members: ['actor'], directOwners: ['actor'] }),
    db.doc('projects/p').set({ ownerId: 'organization:a', number: 1, title: 'plan' }),
    db.doc('projects/q').set({ ownerId: 'other', number: 1, title: 'private' }),
  ])
  await account.update({ version: 2 })
  await db.doc('projects/p/items/d').set({ kind: 'draft', title: 'Draft' })
  assert.equal(await store.setClosed('other', 'p', true, 0), false)
  assert.equal(await store.setClosed('organization:a', 'p', true, 0, 1), false)
  assert.deepEqual(
    await Promise.all([
      store.setClosed('organization:a', 'p', true, 0, 2),
      store.setClosed('organization:a', 'p', true, 0, 2),
    ]).then((results) => results.sort((left, right) => Number(left) - Number(right))),
    [false, true],
  )
  assert.equal(await store.setClosed('organization:a', 'p', false, 0, 2), false)
  assert.equal(await store.setClosed('organization:a', 'p', false, 1, 2), true)
  const [project] = await store.list('organization:a', 'actor', 2)
  assert.deepEqual(
    [project.number, project.items[0].id, project.lifecycle?.closed, project.lifecycle?.version],
    [1, 'd', false, 2],
  )
})
