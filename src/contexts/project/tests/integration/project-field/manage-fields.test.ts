import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreProjects } from '../../../../../bootstrap/dependencies/project/firestore/project.server.ts'
import { manageFields } from '../../../application/commands/project-field/manage-fields.ts'
import type { FieldAction } from '../../../application/ports/out/project-field/manage-fields.ts'

test('Project fields enforce type, scope, version, clear and retry', async (t) => {
  const db = firestoreTest(t)
  const account = db.doc('accounts/organization:a')
  await Promise.all([
    account.set({ version: 1, members: ['actor'], directOwners: ['actor'] }),
    db.doc('projects/p').set({ ownerId: 'organization:a', number: 1, title: 'plan' }),
    db.doc('projects/q').set({ ownerId: 'other', number: 1, title: 'private' }),
    db.doc('projects/p/items/i').set({ kind: 'draft', title: 'work' }),
  ])
  const store = firestoreProjects(db)
  const write = store.writeField('actor', { ownerId: 'organization:a', ownerVersion: 1 })
  const create: FieldAction = {
    action: 'create',
    projectId: 'p',
    field: {
      id: 'status',
      name: 'Status',
      kind: 'single-select',
      options: [{ id: 'todo', name: 'Todo' }],
    },
  }
  assert.equal((await manageFields(create, false, write)).status, 'forbidden')
  assert.equal(await write({ ...create, projectId: 'q' }), false)
  assert.deepEqual(await Promise.all([write(create), write(create)]), [true, true])
  const set = {
    action: 'setValue',
    projectId: 'p',
    itemId: 'i',
    fieldId: 'status',
    value: 'todo',
    expectedVersion: 0,
  } as const
  assert.equal(await write({ ...set, fieldId: 'missing' }), false)
  assert.equal(await write({ ...set, value: 'invalid' }), false)
  assert.equal(await write({ ...set, value: 1 }), false)
  assert.equal(await write(set), true)
  assert.equal(await write(set), true)
  const [project] = await store.list('organization:a', 'actor', 1, { projectNumber: 1 })
  assert.equal(project?.fields?.[0]?.id, 'status')
  assert.deepEqual(project?.items[0]?.fieldValues, [{ fieldId: 'status', value: 'todo', version: 1 }])
  const [summary] = await store.list('organization:a', 'actor', 1, { summaryOnly: true })
  assert.equal(summary?.fields, undefined)
  assert.deepEqual(summary?.items, [])
  assert.equal(await write({ ...set, value: null, expectedVersion: 1 }), true)
  assert.equal(await write(set), false)
  await account.update({ version: 2 })
  assert.equal(await write({ ...set, expectedVersion: 2 }), false)
  assert.deepEqual((await db.doc('projects/p/items/i').get()).get('fieldValues'), [
    { fieldId: 'status', value: null, version: 2 },
  ])
})
