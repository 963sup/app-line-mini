import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreProjects } from '../../../../../bootstrap/dependencies/project/firestore/project.server.ts'
import { convertDraftIssueForActor } from '../../../../../bootstrap/operations/project/project-item/convert-draft-issue.server.ts'
import { adminFirestore } from '../../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { convertDraftIssue } from '../../../application/commands/project-item/convert-draft-issue.ts'

void test('草稿並行轉正保留 Item，撤銷收錄後重送不會重建', async (t) => {
  const db = firestoreTest(t)
  const project = db.doc('projects/p')
  const store = firestoreProjects(db)
  await Promise.all([
    db.doc('users/u').set({ displayName: 'u' }),
    project.set({ ownerId: 'u', number: 1, title: 'plan' }),
    project.collection('items').doc('d').set({ kind: 'draft', title: 'one' }),
    project.collection('items').doc('e').set({ kind: 'draft', title: 'two' }),
    db.doc('repositories/r').set({ ownerId: 'u', name: 'repo', nameKey: 'repo', archived: false }),
    db
      .doc('repositories/s')
      .set({ ownerId: 'u', name: 'another', nameKey: 'another', archived: true }),
  ])
  const owner = { ownerId: 'u', ownerVersion: null },
    convert = store.convertDraft('u', owner, owner)
  const writeField = store.writeField('u', owner)
  assert.ok(
    await writeField({
      action: 'create',
      projectId: 'p',
      field: { id: 'note', name: 'Note', kind: 'text', options: [] },
    }),
  )
  assert.ok(
    await writeField({
      action: 'setValue',
      projectId: 'p',
      itemId: 'd',
      fieldId: 'note',
      value: 'keep on conversion',
      expectedVersion: 0,
    }),
  )
  const intent = { projectId: 'p', itemId: 'd', repositoryId: 'r' }
  assert.equal((await convertDraftIssue(intent, false, convert)).status, 'forbidden')
  assert.equal(await convert({ ...intent, repositoryId: 's' }), false)
  assert.deepEqual(await Promise.all([convert(intent), convert(intent)]), [true, true])
  const items = (await store.list('u', 'u'))[0].items.filter((row) => row.kind === 'issue')
  assert.equal(items.length, 1)
  assert.equal(items[0].id, 'd')
  assert.equal(items[0].title, 'one')
  assert.deepEqual(items[0].fieldValues, [
    { fieldId: 'note', value: 'keep on conversion', version: 1 },
  ])
  assert.deepEqual(
    (await store.list('u', 'u'))[0].items.filter((r) => r.kind === 'draft').map((r) => r.id),
    ['e'],
  )
  await db.doc('repositories/s').update({ archived: false })
  assert.deepEqual(
    (
      await Promise.all(
        ['r', 's'].map((repositoryId) => convert({ ...intent, itemId: 'e', repositoryId })),
      )
    ).sort((left, right) => Number(left) - Number(right)),
    [false, true],
  )
  assert.ok(await store.issueItems('p', 'u', owner).remove('d'))
  assert.equal(await convert(intent), false)
  assert.equal((await db.collection('issues').get()).size, 2)
  assert.deepEqual(
    (await store.list('u', 'u'))[0].items.filter((r) => r.kind === 'draft'),
    [],
  )
})

void test('草稿轉正使用 Project 管理權與目的庫的 Issue 建立資格', async () => {
  const db = adminFirestore()
  const subject = crypto.randomUUID()
  const repositoryOwner = 'organization:' + crypto.randomUUID()
  const unrelatedOwner = crypto.randomUUID()
  const projectId = crypto.randomUUID()
  const repositoryId = crypto.randomUUID()
  const itemId = 'draft'
  const title = '外部協作者的工作'
  const project = db.doc('projects/' + projectId)
  const item = project.collection('items').doc(itemId)
  const repository = db.doc('repositories/' + repositoryId)
  await Promise.all([
    db.doc('users/' + subject).set({ displayName: subject }),
    db.doc('accounts/' + repositoryOwner).set({
      version: 1,
      members: [unrelatedOwner],
      directOwners: [unrelatedOwner],
    }),
    project.set({ ownerId: unrelatedOwner, number: 1, title: 'plan' }),
    item.set({ kind: 'draft', title }),
    repository.set({
      ownerId: repositoryOwner,
      name: 'repo',
      nameKey: 'repo',
      archived: false,
      directRoles: [{ uid: subject, role: 'read' }],
    }),
  ])
  const intent = { subject, projectId, itemId, repositoryId }
  const convert = () => convertDraftIssueForActor({ subject }, intent)
  const issues = db.collection('issues').where('repositoryId', '==', repositoryId)
  assert.equal((await convert()).status, 'not-found')
  await project.update({ ownerId: subject })
  await repository.update({ directRoles: [], directReaders: [subject] })
  assert.equal((await convert()).status, 'not-found')
  assert.deepEqual((await item.get()).data(), { kind: 'draft', title })
  assert.equal((await issues.get()).size, 0)

  await repository.update({ directRoles: [{ uid: subject, role: 'read' }], archived: true })
  assert.equal((await convert()).status, 'conflict')
  assert.equal((await issues.get()).size, 0)

  await repository.update({ archived: false })
  assert.equal((await convert()).status, 'ok')
  assert.equal((await convert()).status, 'ok')
  const result = await issues.get()
  assert.equal(result.size, 1)
  const issueId = result.docs[0].id
  assert.deepEqual((await item.get()).data(), { kind: 'issue', issueId })

  await repository.update({ directRoles: [] })
  assert.equal((await convert()).status, 'not-found')
  assert.equal((await issues.get()).size, 1)
  assert.deepEqual((await item.get()).data(), { kind: 'issue', issueId })

  await repository.update({ directRoles: [{ uid: subject, role: 'read' }] })
  const existingIssue = crypto.randomUUID()
  await db.doc('issues/' + existingIssue).set({ repositoryId, number: 2, title: '既有工作' })
  const linkedItemId = await firestoreProjects(db)
    .issueItems(projectId, subject, { ownerId: subject, ownerVersion: null })
    .add(existingIssue)
  assert.ok(linkedItemId)
  const existingLink = project.collection('items').doc(linkedItemId)
  assert.equal(
    (await convertDraftIssueForActor({ subject }, { ...intent, itemId: linkedItemId })).status,
    'conflict',
  )
  assert.equal((await issues.get()).size, 2)
  assert.deepEqual((await existingLink.get()).data(), { kind: 'issue', issueId: existingIssue })
})
