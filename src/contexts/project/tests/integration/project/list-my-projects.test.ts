import assert from 'node:assert/strict'
import test from 'node:test'
import { Query, Transaction } from 'firebase-admin/firestore'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreProjects } from '../../../../../bootstrap/dependencies/project/firestore/project.server.ts'
import { listMyProjects } from '../../../application/queries/project/list-my-projects.ts'
import * as v from 'valibot'
import { contract } from '../../../contracts/operations/project/list-my-projects.contract.ts'

void test('個人專案只回傳本人草稿，保留空專案', async (t) => {
  const db = firestoreTest(t)
  await Promise.all([
    db.doc('projects/p').set({ ownerId: 'alice', number: 1, title: '工作' }),
    db.doc('projects/q').set({ ownerId: 'alice', number: 2, title: '空' }),
    db.doc('projects/r').set({ ownerId: 'bob', number: 1, title: '私人' }),
    db.doc('projects/p/items/a').set({ kind: 'draft', title: '草稿' }),
    db.doc('projects/r/items/b').set({ kind: 'draft', title: '私人草稿' }),
    db
      .doc('repositories/x')
      .set({ ownerId: 'alice', name: 'Client', nameKey: 'client', archived: false }),
    db
      .doc('repositories/y')
      .set({ ownerId: 'alice', name: 'Server', nameKey: 'server', archived: false }),
    db
      .doc('repositories/z')
      .set({ ownerId: 'bob', name: 'Secret', nameKey: 'secret', archived: false }),
    ...['x', 'y', 'z'].map((repositoryId) =>
      db.doc('projectRepositoryLinks/' + repositoryId).set({ projectId: 'p', repositoryId }),
    ),
  ])
  assert.deepEqual(
    (await listMyProjects('alice', (ownerId) => firestoreProjects(db).list(ownerId, 'alice')))
      .projects,
    [
      {
        id: 'p',
        updatedAt: (await db.doc('projects/p').get()).updateTime!.toMillis(),
        number: 1,
        title: '工作',
        repositories: [
          { id: 'x', name: 'Client' },
          { id: 'y', name: 'Server' },
        ],
        items: [{ id: 'a', kind: 'draft', title: '草稿' }],
      },
      {
        id: 'q',
        updatedAt: (await db.doc('projects/q').get()).updateTime!.toMillis(),
        number: 2,
        title: '空',
        repositories: [],
        items: [],
      },
    ],
  )
  const store = firestoreProjects(db)
  const reads = t.mock.method(Transaction.prototype, 'get')
  assert.deepEqual(
    (await store.list('alice', 'alice', undefined, { projectNumber: 1 })).map((p) => [
      p.id,
      p.items.length,
    ]),
    [['p', 1]],
  )
  const queried = (query: Query) =>
    reads.mock.calls.some(
      ({ arguments: [target] }) => target instanceof Query && target.isEqual(query),
    )
  const items = db.collection('projects/p/items')
  assert.ok(queried(items.limit(40)))
  assert.equal(queried(items), false)
  assert.equal(queried(db.collection('projects/q/items')), false)
  assert.equal(queried(db.collection('projects/q/items').limit(40)), false)
  assert.equal(queried(db.collection('projects/q/views')), false)
  assert.equal(queried(db.collection('projects/q/views').limit(40)), false)
  assert.equal(
    queried(db.collection('projectRepositoryLinks').where('projectId', '==', 'q')),
    false,
  )
  assert.equal(
    queried(db.collection('projectRepositoryLinks').where('projectId', '==', 'q').limit(40)),
    false,
  )
  assert.deepEqual(
    (await store.list('bob', 'bob', undefined, { projectNumber: 1 })).map((p) => p.id),
    ['r'],
  )
  assert.equal(
    (await store.list('alice', 'alice', undefined, { summaryOnly: true })).every(
      (p) => !p.items.length && !p.repositories.length,
    ),
    true,
  )
  const batch = db.batch()
  for (let index = 0; index < 81; index++) {
    const id = 'page-' + index.toString().padStart(2, '0')
    batch.set(items.doc(id), { kind: 'draft', title: id, archived: index === 80 })
  }
  await batch.commit()
  const [paged] = await store.list('alice', 'alice', undefined, { projectNumber: 1 })
  assert.equal(paged.items.length, 81)
  assert.equal(new Set(paged.items.map((row) => row.id)).size, 81)
  assert.equal(paged.items.at(-1)?.id, 'page-79')
  assert.equal(paged.archivedItems?.[0]?.id, 'page-80')
  assert.throws(() => v.parse(contract.input, { ownerId: 'bob' }))
})

void test('舊資料的公開清單欄位與省略值通過輸出契約', () => {
  const row = {
    id: 'legacy',
    number: 1,
    title: 'Plan',
    items: [],
    repositories: [],
    legacyLabel: 'preserved',
  }
  const result = { status: 'ok', projects: [row] }
  assert.deepEqual(v.parse(contract.output, result), result)
  assert.equal(
    v.safeParse(contract.output, {
      status: 'ok',
      projects: [{ ...row, items: [{ kind: 'issue', id: 'bad' }] }],
    }).success,
    false,
  )
})
