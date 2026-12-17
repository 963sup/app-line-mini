import { createRepository } from '../../../../repository/domain/repository/repository.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreFiles } from '../../../../../bootstrap/dependencies/content/firestore/files.server.ts'
import { firestoreRepositories } from '../../../../../bootstrap/dependencies/repository/firestore/repository.server.ts'
import { readFiles } from '../../../application/queries/information/read-files.ts'

void test('File 讀取只返回來源庫可讀的資料，撤權後清單及版本均不可讀', async (t) => {
  const db = firestoreTest(t)
  const account = db.doc('accounts/organization:test')
  await account.set({ version: 1, members: ['owner', 'member'], directOwners: ['owner'] })
  const store = firestoreRepositories(db)
  await store.create(
    createRepository(
      { id: 'repo', name: 'Docs', owner: { id: 'organization:test', kind: 'Organization' } },
      'owner',
      Date.now(),
    ),
    'owner',
    1,
  )
  const create = firestoreFiles(db).writer({
    repositoryId: 'repo',
    ownerId: 'organization:test',
    subject: 'owner',
    ownerVersion: 1,
  })
  const reader = firestoreFiles(db).reader('repo', 'member')
  assert.deepEqual(await readFiles(undefined, reader), { status: 'ok', files: [] })
  const first = await create({
    action: 'create',
    title: 'Evidence',
    file: { path: 'Original', name: 'Original', size: 5, sha256: 'Original' },
    requestId: 'first',
  })
  assert.ok(first)
  assert.deepEqual(await readFiles(undefined, reader), {
    status: 'ok',
    files: [{ id: first.revisionId, fileId: first.fileId, version: 1, title: 'Evidence' }],
  })
  assert.deepEqual(await readFiles(first.fileId, firestoreFiles(db).reader('other', 'member')), {
    status: 'not-found',
  })
  const pinned = () =>
    firestoreFiles(db).storedFile('repo', 'member', first.fileId, first.revisionId)
  assert.equal((await pinned())?.path, 'Original')
  assert.equal(
    await firestoreFiles(db).storedFile('repo', 'member', 'other-file', first.revisionId),
    undefined,
  )
  await account.update({ version: 2, members: ['owner'] })
  assert.equal(await pinned(), undefined)
  assert.deepEqual(await readFiles(undefined, reader), { status: 'not-found' })
  assert.deepEqual(await readFiles(first.fileId, reader), { status: 'not-found' })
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
