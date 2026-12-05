import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../tests/support/firestore.ts'
import { firestoreDocuments } from '../../adapters/out/firestore-documents.server.ts'
import { firestoreRepositories } from '../../adapters/out/firestore-repository.server.ts'
import { execute } from '../../application/commands/write-document.ts'

test('Document 依請求重送、版本衝突及 Repository 封存保護不可變的歷史', async (t) => {
  const db = firestoreTest(t)
  await db.doc('users/owner').set({ displayName: 'owner' })
  const store = firestoreRepositories(db)
  await store.create({ id: 'repo', name: 'Docs', owner: { id: 'owner', kind: 'User' } })
  const write = firestoreDocuments(db).writer({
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
  assert.deepEqual(await execute(create, false, write), { status: 'forbidden' })
  const first = await execute(create, true, write)
  assert.equal(first.status, 'ok')
  assert.deepEqual(await execute(create, true, write), first)
  assert.deepEqual(
    await execute(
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
    documentId: first.documentId,
    expectedVersion: 1,
    requestId: 'append',
    file: { path: 'Second', name: 'Second', size: 5, sha256: 'Second' },
  } as const
  const commands = [append, { ...append, requestId: 'racing' }]
  const results = await Promise.all(commands.map((command) => execute(command, true, write)))
  const winner = results.findIndex((result) => result.status === 'ok')
  const second = results[winner]
  assert.equal(second?.status, 'ok')
  assert.deepEqual(results[1 - winner], { status: 'conflict' })
  await store.setArchived('owner', 'repo', true)
  assert.deepEqual(await execute(commands[winner], true, write), second)
  assert.deepEqual(
    await execute({ ...append, expectedVersion: 2, requestId: 'blocked' }, true, write),
    { status: 'conflict' },
  )
  const history = await firestoreDocuments(db).reader('repo', 'owner').history(first.documentId)
  assert.deepEqual(
    history.map(({ id, title, file }) => [id, title, file?.name]),
    [
      [second.revisionId, 'Evidence', 'Second'],
      [first.revisionId, 'Evidence', 'First'],
    ],
  )
  assert.equal(await store.remove('owner', 'repo'), false)
})
