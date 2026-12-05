import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../tests/support/firestore.ts'
import { firestoreDocuments } from '../../adapters/out/firestore-documents.server.ts'
import { firestoreIssues } from '../../adapters/out/firestore-issue.server.ts'
import { execute } from '../../application/commands/manage-issue-evidence.ts'

test('Issue 固定引用同庫版本，拒絕錯庫與封存寫入，撤權隱藏來源', async (t) => {
  const db = firestoreTest(t)
  await Promise.all([
    db.doc('repositories/r').set({ ownerId: 'owner', name: 'r', nameKey: 'r', archived: false }),
    db.doc('repositories/s').set({ ownerId: 'owner', name: 's', nameKey: 's', archived: false }),
    db.doc('issues/i').set({ repositoryId: 'r', number: 1, title: 'work', version: 1, assigneeId: null, closeReason: null }),
    db.doc('documentRevisions/1').set({ repositoryId: 'r', documentId: 'doc', version: 1, title: 'first', content: 'old' }),
    db.doc('documentRevisions/2').set({ repositoryId: 's', documentId: 'foreign', version: 1, title: 'foreign', content: 'secret' }),
  ])
  const scope = { repositoryId: 'r', ownerId: 'owner', ownerVersion: null, subject: 'owner' }
  const write = firestoreDocuments(db).evidenceWriter(scope)
  const ref = { action: 'link', issueId: 'i', documentId: 'doc', revisionId: '1' } as const
  assert.equal((await execute(ref, false, write)).status, 'forbidden')
  assert.equal(await write({ ...ref, documentId: 'foreign', revisionId: '2' }), false)
  assert.deepEqual(await Promise.all([write(ref), write(ref)]), [true, true])
  await db.doc('documentRevisions/3').set({ repositoryId: 'r', documentId: 'doc', version: 2, title: 'latest', content: 'new' })
  const store = firestoreIssues(db)
  const issueScope = { ...scope, id: 'r' }
  assert.deepEqual((await store.list(issueScope))[0]?.evidence, [
    { documentId: 'doc', revisionId: '1', version: 1, title: 'first' },
  ])
  assert.deepEqual(await store.list({ ...issueScope, subject: 'outsider' }), [])
  await db.doc('repositories/r').update({ archived: true })
  assert.equal(await write({ ...ref, action: 'unlink' }), false)
  await db.doc('repositories/r').update({ archived: false })
  assert.equal(await write({ ...ref, action: 'unlink' }), true)
  assert.equal((await store.list(issueScope))[0]?.evidence, undefined)
  assert.equal(
    (await db.doc('documentRevisions/1').get()).get('content'),
    'old',
  )
})
