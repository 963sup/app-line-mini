import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreProjects } from '../../../../../bootstrap/dependencies/project/firestore/project.server.ts'
import { manageViews } from '../../../application/commands/project-view/manage-views.ts'

void test('視圖定位、並行衝突、撤權及刪除不復活', async (t) => {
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
  assert.equal(row.views[0].filter, 'A')
  const change = { ...create, action: 'update', version: 1 } as const
  assert.deepEqual(
    (await Promise.all([write({ ...change, name: 'B' }), write({ ...change, name: 'C' })])).sort(
      (left, right) => Number(left) - Number(right),
    ),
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

void test('boards reference a live local single-select and keep versioned view identity', async (t) => {
  const db = firestoreTest(t)
  const store = firestoreProjects(db)
  const scope = { ownerId: 'actor', ownerVersion: null }
  await db.doc('users/actor').set({ displayName: 'actor' })
  await store.create('actor', 'p', 'plan')
  await db
    .doc('projects/p/fields/date')
    .set({ id: 'date', name: 'Date', kind: 'date', options: [] })
  const write = store.writeView(scope)
  const board = {
    action: 'create',
    projectId: 'p',
    viewId: 'board',
    name: 'Board',
    layout: 'board',
    groupFieldId: 'status',
    filter: '',
    sort: 'source',
  } as const
  assert.equal(await write({ ...board, groupFieldId: 'missing' }), false)
  assert.equal(await write({ ...board, groupFieldId: 'date' }), false)
  assert.equal(await write(board), true)
  assert.equal(await write(board), true)
  assert.equal(await write({ ...board, layout: 'table' }), false)
  const [project] = await store.list('actor', 'actor')
  assert.equal(project.views?.[0]?.layout, 'board')
  assert.equal(project.views[0].groupFieldId, 'status')
  const field = store.writeField('actor', scope)
  const retire = {
    action: 'delete',
    projectId: 'p',
    fieldId: 'status',
    expectedVersion: 1,
  } as const
  assert.equal(await field(retire), false)
  assert.equal(
    await write({ ...board, action: 'update', version: 1, layout: 'table', groupFieldId: null }),
    true,
  )
  assert.equal(await field(retire), true)
})

void test('roadmap settings reference valid dates or iteration from the same project', async (t) => {
  const db = firestoreTest(t)
  const store = firestoreProjects(db)
  const scope = { ownerId: 'actor', ownerVersion: null }
  await db.doc('users/actor').set({ displayName: 'actor' })
  await store.create('actor', 'p', 'plan')
  await db
    .doc('projects/p/fields/date')
    .set({ id: 'date', name: 'Date', kind: 'date', options: [], version: 1 })
  const write = store.writeView(scope)
  const roadmap = {
    action: 'create',
    projectId: 'p',
    viewId: 'road',
    name: 'Roadmap',
    layout: 'roadmap',
    filter: '',
    sort: 'source',
    roadmap: { startFieldId: null, endFieldId: 'date', iterationFieldId: null },
  } as const
  assert.equal(
    await write({ ...roadmap, roadmap: { ...roadmap.roadmap, endFieldId: 'status' } }),
    false,
  )
  assert.equal(
    await write({ ...roadmap, roadmap: { ...roadmap.roadmap, iterationFieldId: 'missing' } }),
    false,
  )
  assert.equal(await write(roadmap), true)
  assert.equal(await write(roadmap), true)
  const [project] = await store.list('actor', 'actor')
  assert.deepEqual(project.views?.[0]?.roadmap, roadmap.roadmap)
  const retire = { action: 'delete', projectId: 'p', fieldId: 'date', expectedVersion: 1 } as const
  assert.equal(await store.writeField('actor', scope)(retire), false)
  assert.equal(
    await write({
      ...roadmap,
      action: 'update',
      version: 1,
      roadmap: { startFieldId: null, endFieldId: null, iterationFieldId: null },
    }),
    true,
  )
  assert.equal(await store.writeField('actor', scope)(retire), true)
})
