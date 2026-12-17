import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { issueEvidenceWriter } from '../../../../../bootstrap/dependencies/repository/firestore/issue-evidence.server.ts'
import { firestoreIssues } from '../../../../../bootstrap/dependencies/repository/firestore/issue.server.ts'
import { manageIssueEvidence } from '../../../application/commands/issue/manage-issue-evidence.ts'

void test('Issue 固定引用同庫版本，拒絕錯庫與封存寫入，撤權隱藏來源', async (t) => {
  const db = firestoreTest(t)
  await Promise.all([
    db.doc('repositories/r').set({ ownerId: 'owner', name: 'r', nameKey: 'r', archived: false }),
    db.doc('repositories/s').set({ ownerId: 'owner', name: 's', nameKey: 's', archived: false }),
    db.doc('issues/i').set({
      repositoryId: 'r',
      number: 1,
      title: 'work',
      version: 1,
      assigneeId: null,
      closeReason: null,
    }),
    db
      .doc('fileRevisions/1')
      .set({ repositoryId: 'r', fileId: 'doc', version: 1, title: 'first', content: 'old' }),
    db.doc('fileRevisions/2').set({
      repositoryId: 's',
      fileId: 'foreign',
      version: 1,
      title: 'foreign',
      content: 'secret',
    }),
  ])
  const scope = {
    repositoryId: 'r',
    ownerId: 'owner',
    ownerVersion: null,
    ownerGeneration: 0,
    subject: 'owner',
  }
  const write = issueEvidenceWriter(db, scope)
  const ref = { action: 'link', issueId: 'i', fileId: 'doc', revisionId: '1' } as const
  assert.equal((await manageIssueEvidence(ref, false, write)).status, 'forbidden')
  assert.equal(await write({ ...ref, fileId: 'foreign', revisionId: '2' }), false)
  assert.equal(await write({ ...ref, fileId: 'wrong-file' }), false)
  assert.equal(await write({ ...ref, revisionId: 'missing' }), false)
  assert.equal((await db.collection('issueEvidence').get()).empty, true)
  assert.deepEqual(await Promise.all([write(ref), write(ref)]), [true, true])
  await db
    .doc('fileRevisions/3')
    .set({ repositoryId: 'r', fileId: 'doc', version: 2, title: 'latest', content: 'new' })
  const store = firestoreIssues(db)
  const issueScope = { ...scope, id: 'r' }
  assert.deepEqual((await store.list(issueScope))[0]?.evidence, [
    { fileId: 'doc', revisionId: '1', version: 1, title: 'first' },
  ])
  assert.deepEqual(await store.list({ ...issueScope, subject: 'outsider' }), [])
  await db.doc('repositories/r').update({ archived: true })
  assert.equal(await write({ ...ref, action: 'unlink' }), false)
  await db.doc('repositories/r').update({ archived: false })
  // Returning to the same Owner does not make a previous ownership-generation locator current.
  await db.doc('repositories/r').update({ ownerGeneration: 2 })
  assert.equal(await write({ ...ref, action: 'unlink' }), false)
  assert.deepEqual((await store.list({ ...issueScope, ownerGeneration: 2 }))[0]?.evidence, [
    { fileId: 'doc', revisionId: '1', version: 1, title: 'first' },
  ])
  assert.equal(
    await issueEvidenceWriter(db, { ...scope, ownerGeneration: 2 })({ ...ref, action: 'unlink' }),
    true,
  )
  assert.equal((await store.list({ ...issueScope, ownerGeneration: 2 }))[0]?.evidence, undefined)
  assert.equal((await db.doc('fileRevisions/1').get()).get('content'), 'old')
})
