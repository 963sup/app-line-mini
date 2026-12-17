import { createRepository } from '../../../../repository/domain/repository/repository.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreFiles } from '../../../../../bootstrap/dependencies/content/firestore/files.server.ts'
import { firestoreRepositories } from '../../../../../bootstrap/dependencies/repository/firestore/repository.server.ts'
import {
  publishFileRevision,
  writeFile,
} from '../../../application/commands/information/write-file.ts'

void test('File 依請求重送、版本衝突及 Repository 封存保護不可變的歷史', async (t) => {
  const db = firestoreTest(t)
  await db.doc('users/owner').set({ displayName: 'owner' })
  const store = firestoreRepositories(db)
  await store.create(
    createRepository(
      { id: 'repo', name: 'Docs', owner: { id: 'owner', kind: 'User' } },
      'owner',
      Date.now(),
    ),
    'owner',
  )
  const write = firestoreFiles(db).writer({
    repositoryId: 'repo',
    ownerId: 'owner',
    subject: 'owner',
    ownerVersion: null,
  })
  const create = {
    action: 'create',
    requestId: 'create',
    title: ' Evidence ',
    file: { path: 'First', name: 'First', size: 5, sha256: 'First' },
  } as const
  assert.deepEqual(await writeFile(create, false, write), { status: 'forbidden' })
  const first = await writeFile(create, true, write)
  assert.equal(first.status, 'ok')
  assert.deepEqual(await writeFile(create, true, write), first)
  assert.deepEqual(
    await writeFile(
      { ...create, file: { path: 'different', name: 'different', size: 5, sha256: 'different' } },
      true,
      write,
    ),
    {
      status: 'conflict',
    },
  )
  const append = {
    action: 'revise',
    fileId: first.fileId,
    expectedVersion: 1,
    requestId: 'append',
    file: { path: 'Second', name: 'Second', size: 5, sha256: 'Second' },
  } as const
  const commands = [append, { ...append, requestId: 'racing' }]
  const results = await Promise.all(commands.map((command) => writeFile(command, true, write)))
  const winner = results.findIndex((result) => result.status === 'ok')
  const second = results[winner]
  assert.equal(second.status, 'ok')
  assert.deepEqual(results[1 - winner], { status: 'conflict' })
  await store.setArchived('owner', 'repo', true)
  assert.deepEqual(await writeFile(commands[winner], true, write), second)
  assert.deepEqual(
    await writeFile({ ...append, expectedVersion: 2, requestId: 'blocked' }, true, write),
    { status: 'conflict' },
  )
  const history = await firestoreFiles(db).reader('repo', 'owner').history(first.fileId)
  assert.deepEqual(
    history.map(({ id, title, file }) => [id, title, file?.name]),
    [
      [second.revisionId, 'Evidence', 'Second'],
      [first.revisionId, 'Evidence', 'First'],
    ],
  )
  assert.equal(await store.remove('owner', 'repo'), false)
})

// Verify acknowledgement semantics at the real revision store, not a mock success response.
void test('檔案發布重送只清理本次暫存物件，提交結果未知時保留可能已被引用的物件', async (t) => {
  const db = firestoreTest(t)
  await db.doc('users/owner').set({ displayName: 'owner' })
  await firestoreRepositories(db).create(
    createRepository(
      {
        id: 'repo',
        name: 'Docs',
        owner: { id: 'owner', kind: 'User' },
      },
      'owner',
      Date.now(),
    ),
    'owner',
  )
  const write = firestoreFiles(db).writer({
    repositoryId: 'repo',
    ownerId: 'owner',
    subject: 'owner',
    ownerVersion: null,
  })
  const removed: Array<string> = []
  const object = (path: string) => ({ path, name: 'receipt', size: 4, sha256: 'stable-hash' })
  const commit = (file: ReturnType<typeof object>) =>
    writeFile({ action: 'create', requestId: 'fixed', title: 'Receipt', file }, true, write)
  const discard = (path: string) =>
    Promise.try(() => {
      removed.push(path)
    })
  const first = await publishFileRevision(() => Promise.try(() => object('first')), commit, discard)
  assert.equal(first?.status, 'ok')
  assert.deepEqual(
    await publishFileRevision(() => Promise.try(() => object('replay')), commit, discard),
    first,
  )
  assert.deepEqual(removed, ['replay'])
  await assert.rejects(
    publishFileRevision(
      () => Promise.try(() => object('uncertain')),
      async (file) => {
        await writeFile({ action: 'create', requestId: 'new', title: 'Receipt', file }, true, write)
        throw Error('commit acknowledgement lost')
      },
      discard,
    ),
    /acknowledgement lost/,
  )
  assert.deepEqual(removed, ['replay'])
  assert.equal((await db.collection('fileRevisions').get()).size, 2)
})

void test('上傳前取得的庫歸屬世代不能在移轉後復用', async (t) => {
  const db = firestoreTest(t)
  await db.doc('users/owner').set({ displayName: 'owner' })
  const repositories = firestoreRepositories(db)
  await repositories.create(
    createRepository(
      { id: 'repo', name: 'Docs', owner: { id: 'owner', kind: 'User' } },
      'owner',
      Date.now(),
    ),
    'owner',
  )
  const scope = { repositoryId: 'repo', ownerId: 'owner', subject: 'owner', ownerVersion: null }
  const access = await repositories.actorAccess('repo', 'owner')
  assert.equal(access?.ownerGeneration, 0)
  const stale = firestoreFiles(db).writer({ ...scope, ownerGeneration: access.ownerGeneration })
  // A transfer out and back has the same owner but a different generation.
  await db.doc('repositories/repo').update({ ownerGeneration: 2 })
  const command = {
    action: 'create',
    requestId: 'after-transfer',
    title: 'Evidence',
    file: { path: 'staged', name: 'receipt', size: 4, sha256: 'hash' },
  } as const
  assert.deepEqual(await writeFile(command, true, stale), { status: 'conflict' })
  assert.equal((await db.collection('fileRevisions').get()).size, 0)
  const current = firestoreFiles(db).writer({ ...scope, ownerGeneration: 2 })
  assert.equal((await writeFile(command, true, current)).status, 'ok')
  assert.equal((await db.collection('fileRevisions').get()).size, 1)
})
