import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreProjects } from '../../../../../bootstrap/dependencies/project/firestore/project.server.ts'
import { manageViews } from '../../../application/commands/project-view/manage-views.ts'

test('視圖定位、並行衝突、撤權及刪除不復活', async (t) => {
  const db = firestoreTest(t)
  const account = db.doc('accounts/organization:a')
  const store = firestoreProjects(db)
  await Promise.all([
    account.set({ version: 1, members: ['actor'], directOwners: ['actor'] }),
    db.doc('projects/p').set({ ownerId: 'organization:a', number: 1, title: 'plan' }),
    db.doc('projects/q').set({ ownerId: 'other', number: 1, title: 'private' }),
  ])
  const write = store.writeView({ ownerId: 'organization:a', ownerVersion: 1 }),
    create = {
      projectId: 'p',
      viewId: 'v',
      action: 'create',
      name: 'Review',
      sort: 'asc',
      filter: 'A',
    } as const
  assert.equal((await manageViews(create, false, write)).status, 'forbidden')
  assert.equal(await write({ ...create, projectId: 'q' }), false)
  assert.deepEqual(await Promise.all([write(create), write(create)]), [true, true])
  const [row] = await store.list('organization:a', 'actor', 1)
  assert.equal(row.views?.[0]?.id, 'v')
  assert.equal(row.views?.[0]?.filter, 'A')
  const change = { ...create, action: 'update', version: 1 } as const
  assert.deepEqual(
    (await Promise.all([write({ ...change, name: 'B' }), write({ ...change, name: 'C' })])).sort(),
    [false, true],
  )
  await account.update({ version: 2 })
  const del = { action: 'delete', projectId: 'p', viewId: 'v', version: 2 } as const
  assert.equal(await write(del), false)
  const current = store.writeView({ ownerId: 'organization:a', ownerVersion: 2 })
  assert.ok(await current(del))
  assert.equal(await current(create), false)
  assert.equal((await store.list('organization:a', 'actor', 2))[0].views, undefined)
})
