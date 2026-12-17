import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreProjects } from '../../../../../bootstrap/dependencies/project/firestore/project.server.ts'
import { createDraftIssue } from '../../../application/commands/project-item/create-draft-issue.ts'

void test('Project 草稿可獨立建立，並行重送、跨 Owner 和撤權均受提交處約束', async (t) => {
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

void test('draft edits are versioned and deletion cannot resurrect or convert a draft', async (t) => {
  const db = firestoreTest(t)
  const store = firestoreProjects(db)
  const scope = { ownerId: 'actor', ownerVersion: null }
  await db.doc('users/actor').set({ displayName: 'actor' })
  await db.doc('projects/p').set({ ownerId: 'actor', number: 1, title: 'plan' })
  await db.doc('repositories/r').set({ ownerId: 'actor', name: 'r', nameKey: 'r', archived: false })
  const create = store.createDraft('actor', scope)
  const intent = { projectId: 'p', title: 'draft', requestId: 'request' }
  const itemId = await create(intent)
  assert.ok(itemId)
  const write = store.writeDraft(scope)
  const edit = {
    action: 'edit',
    projectId: 'p',
    itemId,
    expectedVersion: 0,
    title: 'updated',
    body: 'details',
  } as const
  assert.equal(await write(edit), true)
  assert.equal(await write(edit), true)
  assert.equal(await write({ ...edit, title: 'stale' }), false)
  const [project] = await store.list('actor', 'actor', undefined, { projectNumber: 1 })
  assert.equal(project.items[0]?.title, 'updated')
  const item = project.items[0]
  assert.equal(item.kind === 'draft' && item.body, 'details')
  const convert = store.convertDraft('actor', scope, scope)
  assert.equal(await convert({ projectId: 'p', itemId, repositoryId: 'r' }), true)
  const [converted] = await store.list('actor', 'actor', undefined, { projectNumber: 1 })
  const source = converted.items[0]
  assert.ok(source.kind === 'issue')
  assert.equal((await db.doc('issues/' + source.issueId).get()).get('body'), 'details')
  assert.equal(await write({ ...edit, expectedVersion: 1 }), false)
  const deleteIntent = { ...intent, requestId: 'another' }
  const deletedId = await create(deleteIntent)
  assert.ok(deletedId)
  const remove = {
    action: 'delete',
    projectId: 'p',
    itemId: deletedId,
    expectedVersion: 0,
  } as const
  assert.equal(await write(remove), true)
  assert.equal(await write(remove), true)
  assert.equal(await create(deleteIntent), undefined)
  assert.equal(await convert({ projectId: 'p', itemId: deletedId, repositoryId: 'r' }), false)
  assert.equal(
    await store.writeItemArchive(
      'actor',
      scope,
    )({ projectId: 'p', itemId: deletedId, archived: false }),
    false,
  )
  const [after] = await store.list('actor', 'actor', undefined, { projectNumber: 1 })
  assert.equal(after.items.length, 1)
})
