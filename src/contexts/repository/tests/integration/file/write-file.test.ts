import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreFiles } from '../../../../../bootstrap/dependencies/repository/firestore/files.server.ts'
import { firestoreRepositories } from '../../../../../bootstrap/dependencies/repository/firestore/repository.server.ts'
import { writeFile } from '../../../application/commands/file/write-file.ts'

test('File 依請求重送、版本衝突及 Repository 封存保護不可變的歷史', async (t) => {
  const db = firestoreTest(t)
  await db.doc('users/owner').set({ displayName: 'owner' })
  const store = firestoreRepositories(db)
  await store.create({ id: 'repo', name: 'Docs', owner: { id: 'owner', kind: 'User' } })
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
  assert.equal(second?.status, 'ok')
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
