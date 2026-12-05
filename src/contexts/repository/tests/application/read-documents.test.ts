import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../tests/support/firestore.ts'
import { firestoreDocuments } from '../../adapters/out/firestore-documents.server.ts'
import { firestoreRepositories } from '../../adapters/out/firestore-repository.server.ts'
import { execute } from '../../application/queries/read-documents.ts'

test('Document 讀取只返回來源庫可讀的資料，撤權後清單及版本均不可讀', async (t) => {
  const db = firestoreTest(t)
  const account = db.doc('accounts/organization:test')
  await account.set({ version: 1, members: ['owner', 'member'], directOwners: ['owner'] })
  const store = firestoreRepositories(db)
  await store.create(
    { id: 'repo', name: 'Docs', owner: { id: 'organization:test', kind: 'Organization' } },
    1,
  )
  const create = firestoreDocuments(db).writer({
    repositoryId: 'repo',
    ownerId: 'organization:test',
    subject: 'owner',
    ownerVersion: 1,
  })
  const first = await create({
    action: 'create',
    title: 'Evidence',
    file: { path: 'Original', name: 'Original', size: 5, sha256: 'Original' },
    requestId: 'first',
  })
  assert.ok(first)
  const reader = firestoreDocuments(db).reader('repo', 'member')
  assert.deepEqual(await execute(undefined, reader), {
    status: 'ok',
    documents: [
      { id: first.revisionId, documentId: first.documentId, version: 1, title: 'Evidence' },
    ],
  })
  assert.deepEqual(
    await execute(first.documentId, firestoreDocuments(db).reader('other', 'member')),
    {
      status: 'not-found',
    },
  )
  await account.update({ version: 2, members: ['owner'] })
  assert.deepEqual(await execute(undefined, reader), { status: 'ok', documents: [] })
  assert.deepEqual(await execute(first.documentId, reader), { status: 'not-found' })
  assert.equal(
    await create({
      action: 'create',
      title: 'Stale',
      file: { path: 'Denied', name: 'Denied', size: 5, sha256: 'Denied' },
      requestId: 'stale',
    }),
    undefined,
  )
})
