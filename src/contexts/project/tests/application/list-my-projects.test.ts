import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../tests/support/firestore.ts'
import { firestoreProjects } from '../../adapters/out/firestore-project.server.ts'
import { execute } from '../../application/queries/list-my-projects.ts'
import { parse } from '../../adapters/in/list-my-projects.input.ts'

test('個人專案只回傳本人草稿，保留空專案', async (t) => {
  const db = firestoreTest(t)
  await Promise.all([
    db.doc('projects/p').set({ ownerId: 'alice', number: 1, title: '工作' }),
    db.doc('projects/q').set({ ownerId: 'alice', number: 2, title: '空' }),
    db.doc('projects/r').set({ ownerId: 'bob', number: 1, title: '私人' }),
    db.doc('projects/p/items/a').set({ kind: 'draft', title: '草稿' }),
    db.doc('projects/r/items/b').set({ kind: 'draft', title: '私人草稿' }),
    db.doc('repositories/x').set({ ownerId: 'alice', name: 'Client', nameKey: 'client', archived: false }),
    db.doc('repositories/y').set({ ownerId: 'alice', name: 'Server', nameKey: 'server', archived: false }),
    db.doc('repositories/z').set({ ownerId: 'bob', name: 'Secret', nameKey: 'secret', archived: false }),
    ...['x', 'y', 'z'].map(repositoryId => db.doc('projectRepositoryLinks/' + repositoryId).set({ projectId: 'p', repositoryId })),
  ])
  assert.deepEqual((await execute('alice', (ownerId) => firestoreProjects(db).list(ownerId, 'alice'))).projects, [
    { id: 'p', updatedAt: (await db.doc('projects/p').get()).updateTime!.toMillis(), number: 1, title: '工作', repositories: [{ id: 'x', name: 'Client' }, { id: 'y', name: 'Server' }], items: [{ id: 'a', kind: 'draft', title: '草稿' }] },
    { id: 'q', updatedAt: (await db.doc('projects/q').get()).updateTime!.toMillis(), number: 2, title: '空', repositories: [], items: [] },
  ])
  assert.throws(() => parse({ ownerId: 'bob' }))
})
