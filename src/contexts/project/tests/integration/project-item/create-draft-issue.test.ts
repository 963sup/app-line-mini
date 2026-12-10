import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreProjects } from '../../../../../bootstrap/dependencies/project/firestore/project.server.ts'
import { createDraftIssue } from '../../../application/commands/project-item/create-draft-issue.ts'

test('Project 草稿可獨立建立，並行重送、跨 Owner 和撤權均受提交處約束', async (t) => {
  const db = firestoreTest(t)
  const account = db.doc('accounts/organization:a')
  const store = firestoreProjects(db)
  await Promise.all([
    account.set({ version: 1, members: ['actor'], directOwners: ['actor'] }),
    db.doc('projects/p').set({ ownerId: 'organization:a', number: 1, title: 'plan' }),
    db.doc('projects/q').set({ ownerId: 'other', number: 1, title: 'private' }),
  ])
  const create = store.createDraft('actor', { ownerId: 'organization:a', ownerVersion: 1 })
  const intent = { projectId: 'p', requestId: 'intent', title: ' plan ' }
  assert.equal((await createDraftIssue(intent, false, create)).status, 'forbidden')
  const [a, b] = await Promise.all([
    createDraftIssue(intent, true, create),
    createDraftIssue(intent, true, create),
  ])
  assert.equal(a.status, 'ok')
  assert.deepEqual(a, b)
  assert.equal(
    (await createDraftIssue({ ...intent, title: 'different' }, true, create)).status,
    'conflict',
  )
  assert.equal(
    (await createDraftIssue({ ...intent, projectId: 'q' }, true, create)).status,
    'conflict',
  )
  assert.equal((await store.list('organization:a', 'actor', 1)).length, 1)
  assert.equal((await store.list('organization:a', 'actor', 1))[0].items[0].title, 'plan')
  await account.update({ version: 2 })
  assert.equal((await createDraftIssue(intent, true, create)).status, 'conflict')
})
