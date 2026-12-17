import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreClassifications } from '../../../../../bootstrap/dependencies/repository/firestore/classifications.server.ts'
import { firestoreProjects } from '../../../../../bootstrap/dependencies/project/firestore/project.server.ts'
import { manageFields } from '../../../application/commands/project-field/manage-fields.ts'
import { generateIterationOptions } from '../../../domain/project-field/project-field.ts'
import type { FieldAction } from '../../../application/ports/out/project-field/manage-fields.ts'
import * as v from 'valibot'
import { contract } from '../../../contracts/operations/project/list-my-projects.contract.ts'

void test('Project fields enforce type, scope, version, clear and retry', async (t) => {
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
  // A same-version snapshot under a different field key cannot authorize this write.
  const field = db.doc('projects/p/fields/status')
  await field.update({ id: 'other' })
  assert.equal(await write(set), false)
  assert.equal((await db.doc('projects/p/items/i').get()).get('fieldValues'), undefined)
  assert.equal(await write(create), false)
  assert.deepEqual((await store.list('organization:a', 'actor', 1))[0].fields, undefined)
  await field.update({ id: 'status' })
  assert.equal(await write({ ...set, fieldId: 'missing' }), false)
  assert.equal(await write({ ...set, value: 'invalid' }), false)
  assert.equal(await write({ ...set, value: 1 }), false)
  assert.equal(await write(set), true)
  assert.equal(await write(set), true)
  const [project] = await store.list('organization:a', 'actor', 1, { projectNumber: 1 })
  assert.equal(project.fields?.[0]?.id, 'status')
  const expectedValue = { fieldId: 'status', value: 'todo', version: 1 }
  assert.deepEqual(project.items[0]?.fieldValues, [expectedValue])
  const [summary] = await store.list('organization:a', 'actor', 1, { summaryOnly: true })
  assert.equal(summary.fields, undefined)
  assert.deepEqual(summary.items, [])
  assert.equal(await write({ ...set, value: null, expectedVersion: 1 }), true)
  assert.equal(await write(set), false)
  await account.update({ version: 2 })
  assert.equal(await write({ ...set, expectedVersion: 2 }), false)
  const cleared = await db.doc('projects/p/items/i').get()
  const clearedValue = { fieldId: 'status', value: null, version: 2 }
  assert.deepEqual(cleared.get('fieldValues'), [clearedValue])
})

void test('多 Repository 收錄、欄位隔離、來源撤權與刪除不影響來源 Issue', async (t) => {
  const db = firestoreTest(t)
  const store = firestoreProjects(db)
  const subject = 'actor'
  const scope = { ownerId: subject, ownerVersion: null }
  const issueIds = ['issue-a', 'issue-b', 'issue-c']
  const repositoryIds = ['repo-a', 'repo-b', 'repo-c']
  await Promise.all([
    db.doc('users/actor').set({ displayName: subject }),
    db.doc('accounts/organization:b').set({
      version: 1,
      members: ['other'],
      directOwners: ['other'],
    }),
    db.doc('projects/p').set({ ownerId: subject, number: 1, title: 'plan' }),
    db.doc('projects/q').set({ ownerId: subject, number: 2, title: 'another plan' }),
    ...repositoryIds.map((id, index) =>
      db.doc('repositories/' + id).set({
        ownerId: index === 2 ? 'organization:b' : subject,
        name: id,
        nameKey: id,
        archived: false,
        ...(index === 2 && { directRoles: [{ uid: subject, role: 'read' }] }),
      }),
    ),
    ...issueIds.map((id, index) =>
      db.doc('issues/' + id).set({
        repositoryId: repositoryIds[index],
        title: id,
        number: 1,
        closeReason: null,
      }),
    ),
  ])

  const included = store.issueItems('p', subject, scope)
  const itemIds = await Promise.all(issueIds.map((id) => included.add(id)))
  const [first, second, third] = itemIds
  assert.ok(first && second && third)
  assert.equal(new Set(itemIds).size, 3)
  assert.equal(await included.add(issueIds[0]), first)
  const otherItem = await store.issueItems('q', subject, scope).add(issueIds[0])
  assert.ok(otherItem)

  const write = store.writeField(subject, scope)
  const options = [
    { id: 'high', name: 'High' },
    { id: 'low', name: 'Low' },
  ]
  const definition: FieldAction = {
    action: 'create',
    projectId: 'p',
    field: { id: 'priority', name: 'Priority', kind: 'single-select', options },
  }
  assert.ok(await write(definition))
  assert.ok(await write({ ...definition, projectId: 'q' }))
  const set = {
    action: 'setValue',
    projectId: 'p',
    fieldId: 'priority',
    expectedVersion: 0,
    value: 'high',
  } as const
  const assignments = [first, second, third].map((itemId) => write({ ...set, itemId }))
  assert.deepEqual(await Promise.all(assignments), [true, true, true])
  assert.equal(await write({ ...set, projectId: 'q', itemId: otherItem, value: 'low' }), true)
  assert.equal(await write({ ...set, projectId: 'q', itemId: first }), false)

  const link = store.writeRepositoryLink(subject, scope)
  for (const repositoryId of repositoryIds.slice(0, 2)) {
    assert.ok(await link({ action: 'link', projectId: 'p', repositoryId }))
  }
  assert.equal(await link({ action: 'link', projectId: 'p', repositoryId: 'repo-c' }), false)
  const writeView = store.writeView(scope)
  const viewCreated = await writeView({
    action: 'create',
    projectId: 'p',
    viewId: 'table',
    name: 'All work',
    filter: '',
    sort: 'source',
  })
  assert.ok(viewCreated)

  async function readProject(projectNumber: number) {
    const projects = await store.list(subject, subject, undefined, { projectNumber })
    v.parse(contract.output, { status: 'ok', projects })
    assert.equal(projects.length, 1)
    return projects[0]
  }

  const initial = await readProject(1)
  assert.deepEqual(
    initial.repositories
      .map((repo) => repo.id)
      .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)),
    ['repo-a', 'repo-b'],
  )
  assert.equal(initial.fields?.[0]?.id, 'priority')
  assert.equal(initial.views?.[0]?.id, 'table')
  const sources = initial.items.flatMap((item) => {
    if (item.kind !== 'issue') return []
    return [[item.repositoryId, item.number, item.fieldValues?.[0]?.value]]
  })
  assert.deepEqual(
    sources.sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)),
    repositoryIds.map((id) => [id, 1, 'high']),
  )
  assert.equal((await readProject(2)).items[0]?.fieldValues?.[0]?.value, 'low')

  await db.doc('repositories/repo-c').update({ directRoles: [] })
  const revoked = await readProject(1)
  assert.deepEqual(
    revoked.items
      .map((item) => item.id)
      .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)),
    [first, second].sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)),
  )
  // Replay and archive must reauthorize the same source even when no new value is needed.
  assert.equal(await write({ ...set, itemId: third }), false)
  assert.equal(
    await store.writeItemArchive(subject, scope)({ projectId: 'p', itemId: third, archived: true }),
    false,
  )
  assert.equal(await write({ ...set, itemId: third, expectedVersion: 1, value: 'low' }), false)
  const hidden = await db.doc('projects/p/items/' + third).get()
  const retainedValue = { fieldId: 'priority', value: 'high', version: 1 }
  assert.deepEqual(hidden.get('fieldValues'), [retainedValue])
  assert.equal(hidden.get('archived'), undefined)

  assert.ok(await link({ action: 'unlink', projectId: 'p', repositoryId: 'repo-a' }))
  const unlinked = await readProject(1)
  assert.deepEqual(
    unlinked.repositories.map((repo) => repo.id),
    ['repo-b'],
  )
  assert.deepEqual(
    unlinked.items
      .map((item) => item.id)
      .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)),
    [first, second].sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)),
  )
  assert.ok(await included.remove(first))
  assert.equal((await readProject(1)).items.length, 1)
  assert.equal((await readProject(2)).items[0]?.fieldValues?.[0]?.value, 'low')
  assert.ok(await store.remove(subject, 'p'))
  assert.equal((await db.doc('projects/p/fields/priority').get()).exists, false)
  assert.equal((await db.collection('projects/p/items').get()).size, 0)
  for (const [index, id] of issueIds.entries()) {
    assert.deepEqual((await db.doc('issues/' + id).get()).data(), {
      repositoryId: repositoryIds[index],
      title: id,
      number: 1,
      closeReason: null,
    })
  }
  assert.equal((await readProject(2)).items[0]?.fieldValues?.[0]?.value, 'low')
})

void test('欄位定義的版本、選項身分、退役及跨庫引用保持一致', async (t) => {
  const db = firestoreTest(t)
  const scope = { ownerId: 'actor', ownerVersion: null }
  await Promise.all([
    db.doc('users/actor').set({ displayName: 'Actor' }),
    db.doc('projects/p').set({ ownerId: 'actor', number: 1, title: 'plan' }),
    db.doc('projects/p/items/i').set({ kind: 'draft', title: 'work' }),
    db.doc('projects/p/items/j').set({ kind: 'draft', title: 'archived', archived: true }),
    db.doc('projects/q').set({ ownerId: 'other', number: 1, title: 'private' }),
  ])
  const store = firestoreProjects(db)
  const write = store.writeField('actor', scope)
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
  assert.equal(await write(create), true)
  assert.equal(
    await write({ ...create, field: { ...create.field, id: 'priority', name: 'Priority' } }),
    true,
  )
  const set = {
    action: 'setValue',
    projectId: 'p',
    itemId: 'i',
    fieldId: 'status',
    value: 'todo',
    expectedVersion: 0,
  } as const
  assert.equal(await write(set), true)
  assert.equal(await write({ ...set, itemId: 'j' }), true)
  const update: Extract<FieldAction, { action: 'update' }> = {
    action: 'update',
    projectId: 'p',
    fieldId: 'status',
    expectedVersion: 1,
    name: 'Planning',
    options: [
      { id: 'todo', name: 'Next' },
      { id: 'done', name: 'Done' },
    ],
  } as const
  const options = [...update.options]
  assert.equal(await write({ ...update, options, name: 'Priority' }), false)
  assert.equal(await write({ ...update, options: [options[1]] }), false)
  assert.equal(await write({ ...update, options, projectId: 'q' }), false)
  assert.equal((await manageFields({ ...update, options }, false, write)).status, 'forbidden')
  assert.deepEqual(
    await Promise.all([write({ ...update, options }), write({ ...update, options })]),
    [true, true],
  )
  assert.equal(await write({ ...update, options, name: 'Stale' }), false)
  const [project] = await store.list('actor', 'actor', undefined, { projectNumber: 1 })
  assert.equal(project.fields?.find((field) => field.id === 'status')?.name, 'Planning')
  assert.equal(project.fields.find((field) => field.id === 'status')?.version, 2)
  assert.equal(project.items[0]?.fieldValues?.[0]?.value, 'todo')
  assert.equal(project.archivedItems?.[0]?.fieldValues?.[0]?.value, 'todo')
  const remove = {
    action: 'delete',
    projectId: 'p',
    fieldId: 'status',
    expectedVersion: 2,
  } as const
  assert.equal(await write({ ...remove, expectedVersion: 1 }), false)
  assert.equal(await write(remove), true)
  assert.equal(await write(remove), true)
  assert.equal(await write(create), false)
  assert.equal(await write({ ...set, expectedVersion: 1, value: 'done' }), false)
  const [after] = await store.list('actor', 'actor', undefined, { projectNumber: 1 })
  assert.equal(
    after.fields?.some((field) => field.id === 'status'),
    false,
  )
  assert.deepEqual(after.items[0]?.fieldValues, [])
  assert.deepEqual(after.archivedItems?.[0]?.fieldValues, [])
  assert.equal((await db.doc('projects/p/fields/status').get()).get('retired'), true)
  assert.deepEqual((await db.doc('projects/p/items/i').get()).get('fieldValues'), [
    { fieldId: 'status', value: 'todo', version: 1 },
  ])
})

void test('new projects have one independent planning Status', async (t) => {
  const db = firestoreTest(t)
  const store = firestoreProjects(db)
  const subject = 'actor'
  const scope = { ownerId: subject, ownerVersion: null }
  await db.doc('users/actor').set({ displayName: subject })
  await db.doc('repositories/r').set({ ownerId: subject, name: 'r', nameKey: 'r', archived: false })
  await db
    .doc('issues/source')
    .set({ repositoryId: 'r', title: 'work', number: 1, closeReason: null })
  assert.ok(await store.create(subject, 'p', 'plan'))
  assert.ok(await store.create(subject, 'q', 'other'))
  assert.ok(await store.create(subject, 'p', 'plan'))
  const first = await store.issueItems('p', subject, scope).add('source')
  const second = await store.issueItems('q', subject, scope).add('source')
  assert.ok(first && second)
  const write = store.writeField(subject, scope)
  const [p] = await store.list(subject, subject, undefined, { projectNumber: 1 })
  const field = p.fields?.find((candidateField) => candidateField.role === 'status')
  assert.ok(field)
  assert.deepEqual(
    field.options.map((option) => option.id),
    ['todo', 'in-progress', 'done'],
  )
  assert.equal(
    await write({
      action: 'create',
      projectId: 'p',
      field: { ...field, id: 'other-status', name: 'Other status' },
    }),
    false,
  )
  assert.equal(
    await write({
      action: 'setValue',
      projectId: 'p',
      itemId: first,
      fieldId: field.id,
      value: 'done',
      expectedVersion: 0,
    }),
    true,
  )
  const [updated] = await store.list(subject, subject, undefined, { projectNumber: 1 })
  const [other] = await store.list(subject, subject, undefined, { projectNumber: 2 })
  assert.equal(updated.items[0]?.fieldValues?.[0]?.value, 'done')
  assert.equal(other.items[0]?.fieldValues?.[0]?.value, undefined)
  assert.equal((await db.doc('issues/source').get()).get('closeReason'), null)
  v.parse(contract.output, { status: 'ok', projects: [updated] })
})

void test('milestone projection follows source assignment, date and repository authorization', async (t) => {
  const db = firestoreTest(t)
  const store = firestoreProjects(db)
  const scope = { ownerId: 'actor', ownerVersion: null }
  await db.doc('users/actor').set({ displayName: 'actor' })
  await db.doc('repositories/r').set({ ownerId: 'actor', name: 'r', nameKey: 'r', archived: false })
  await db.doc('issues/i').set({ repositoryId: 'r', title: 'source', number: 1, closeReason: null })
  await db.doc('issueMilestones/i').set({ repositoryId: 'r', milestoneId: 'm' })
  const ref = db.doc('milestones/m')
  await ref.set({
    repositoryId: 'r',
    number: 1,
    title: 'Release',
    dueOn: '2027-01-01',
    state: 'open',
    version: 1,
  })
  await store.create('actor', 'p', 'plan')
  assert.ok(await store.issueItems('p', 'actor', scope).add('i'))
  const read = async () => {
    const [project] = await store.list('actor', 'actor')
    v.parse(contract.output, { status: 'ok', projects: [project] })
    const item = project.items[0]
    return item.kind === 'issue' ? item.milestone : undefined
  }
  assert.equal((await read())?.dueOn, '2027-01-01')
  await ref.update({ dueOn: '2027-02-01' })
  assert.equal((await read())?.dueOn, '2027-02-01')
  await ref.update({ repositoryId: 'other' })
  assert.equal(await read(), undefined)
  await ref.update({ repositoryId: 'r', state: 'deleted' })
  assert.equal(await read(), undefined)
  await db.doc('repositories/r').update({ ownerId: 'other' })
  const projects = await store.list('actor', 'actor')
  v.parse(contract.output, { status: 'ok', projects })
  assert.deepEqual(projects[0].items, [])
})

void test('Iteration periods keep stable identity and reject overlap or invalid value', async (t) => {
  const db = firestoreTest(t)
  const store = firestoreProjects(db)
  await db.doc('users/actor').set({ displayName: 'actor' })
  await store.create('actor', 'p', 'plan')
  const scope = { ownerId: 'actor', ownerVersion: null }
  const write = store.writeField('actor', scope)
  const periods = [
    { id: 's1', name: 'Sprint 1', startOn: '2027-01-01', endOn: '2027-01-14' },
    { id: 's2', name: 'Sprint 2', startOn: '2027-01-15', endOn: '2027-01-28' },
  ]
  const intent: Extract<FieldAction, { action: 'create' }> = {
    action: 'create',
    projectId: 'p',
    field: { id: 'sprint', name: 'Iteration', kind: 'iteration', options: periods },
  }
  assert.equal(
    await write({
      ...intent,
      field: { ...intent.field, options: [periods[0], { ...periods[1], startOn: '2027-01-14' }] },
    }),
    false,
  )
  assert.equal(await write(intent), true)
  assert.equal(await write(intent), true)
  assert.equal(
    await write({
      ...intent,
      field: { ...intent.field, options: [periods[0], { ...periods[1], endOn: '2027-01-29' }] },
    }),
    false,
  )
  const itemId = await store.createDraft(
    'actor',
    scope,
  )({ projectId: 'p', title: 'work', requestId: 'req' })
  assert.ok(itemId)
  const set = {
    action: 'setValue',
    projectId: 'p',
    itemId,
    fieldId: 'sprint',
    value: 's1',
    expectedVersion: 0,
  } as const
  assert.equal(await write({ ...set, value: 'unknown' }), false)
  assert.equal(await write(set), true)
  const update: Extract<FieldAction, { action: 'update' }> = {
    action: 'update',
    projectId: 'p',
    fieldId: 'sprint',
    name: 'Iteration',
    options: [{ ...periods[0], name: 'Renamed' }, periods[1]],
    expectedVersion: 1,
  } as const
  assert.equal(await write(update), true)
  const [project] = await store.list('actor', 'actor')
  v.parse(contract.output, { status: 'ok', projects: [project] })
  assert.equal(project.fields?.find((field) => field.id === 'sprint')?.options[0]?.name, 'Renamed')
  assert.equal(project.items[0]?.fieldValues?.[0]?.value, 's1')
})

void test('iteration generation produces inclusive non-overlapping periods and retired IDs stay invalid', async (t) => {
  const db = firestoreTest(t)
  const store = firestoreProjects(db)
  const scope = { ownerId: 'actor', ownerVersion: null }
  await db.doc('users/actor').set({ displayName: 'actor' })
  await store.create('actor', 'p', 'plan')
  const periods = generateIterationOptions('2028-02-27', 3, ['s1', 's2', 's3'])
  assert.deepEqual(
    periods.map(({ startOn, endOn }) => [startOn, endOn]),
    [
      ['2028-02-27', '2028-02-29'],
      ['2028-03-01', '2028-03-03'],
      ['2028-03-04', '2028-03-06'],
    ],
  )
  assert.deepEqual(generateIterationOptions('2027-02-29', 3, ['x']), [])
  const write = store.writeField('actor', scope)
  assert.equal(
    await write({
      action: 'create',
      projectId: 'p',
      field: { id: 'sprint', name: 'Sprint', kind: 'iteration', options: periods },
    }),
    true,
  )
  const id = await store.createDraft(
    'actor',
    scope,
  )({ projectId: 'p', title: 'Work', requestId: 'work' })
  assert.ok(id)
  assert.equal(
    await write({
      action: 'setValue',
      projectId: 'p',
      itemId: id,
      fieldId: 'sprint',
      value: 's1',
      expectedVersion: 0,
    }),
    true,
  )
  const update: Extract<FieldAction, { action: 'update' }> = {
    action: 'update',
    projectId: 'p',
    fieldId: 'sprint',
    name: 'Sprint',
    options: periods.slice(1),
    removeOptionIds: ['s1'],
    expectedVersion: 1,
  }
  assert.equal(await write(update), true)
  const [project] = await store.list('actor', 'actor')
  assert.deepEqual(project.items[0]?.fieldValues, [{ fieldId: 'sprint', value: null, version: 1 }])
  assert.equal(
    await write({ ...update, options: periods, expectedVersion: 2, removeOptionIds: [] }),
    false,
  )
})

void test('defaults apply only on new Items and explicit option retirement cannot resurrect values', async (t) => {
  const db = firestoreTest(t)
  const store = firestoreProjects(db)
  const scope = { ownerId: 'actor', ownerVersion: null }
  await db.doc('users/actor').set({ displayName: 'actor' })
  await store.create('actor', 'p', 'plan')
  const create = store.createDraft('actor', scope)
  const oldId = await create({ projectId: 'p', title: 'Old', requestId: 'old' })
  assert.ok(oldId)
  const write = store.writeField('actor', scope)
  const options = [
    { id: 'a', name: 'A' },
    { id: 'b', name: 'B' },
  ]
  const field = {
    id: 'priority',
    name: 'Priority',
    kind: 'single-select' as const,
    options,
    defaultOptionId: 'a',
  }
  assert.equal(
    await write({
      action: 'create',
      projectId: 'p',
      field: { ...field, defaultOptionId: 'unknown' },
    }),
    false,
  )
  assert.equal(await write({ action: 'create', projectId: 'p', field }), true)
  const fresh = await create({ projectId: 'p', title: 'New', requestId: 'new' })
  assert.ok(fresh)
  await db.doc('repositories/r').set({ ownerId: 'actor', name: 'r', nameKey: 'r', archived: false })
  await db.doc('issues/i').set({ repositoryId: 'r', number: 1, title: 'Source', closeReason: null })
  const included = await store.issueItems('p', 'actor', scope).add('i')
  assert.ok(included)
  const values = async () => {
    const [project] = await store.list('actor', 'actor')
    v.parse(contract.output, { status: 'ok', projects: [project] })
    return new Map(
      project.items.map((item) => [
        item.id,
        item.fieldValues?.find((value) => value.fieldId === 'priority'),
      ]),
    )
  }
  assert.equal((await values()).get(oldId), undefined)
  assert.deepEqual((await values()).get(fresh), { fieldId: 'priority', value: 'a', version: 1 })
  assert.deepEqual((await values()).get(included), { fieldId: 'priority', value: 'a', version: 1 })
  const update: Extract<FieldAction, { action: 'update' }> = {
    action: 'update',
    projectId: 'p',
    fieldId: 'priority',
    name: 'Priority',
    options: [options[1]],
    expectedVersion: 1,
    removeOptionIds: ['a'],
    defaultOptionId: 'b',
  }
  assert.equal(await write({ ...update, removeOptionIds: [] }), false)
  assert.equal(await write(update), true)
  assert.equal(await write(update), true)
  assert.deepEqual((await values()).get(fresh), { fieldId: 'priority', value: null, version: 1 })
  assert.equal(await write({ ...update, options, expectedVersion: 2, removeOptionIds: [] }), false)
  assert.equal(
    await write({
      action: 'setValue',
      projectId: 'p',
      itemId: fresh,
      fieldId: 'priority',
      value: 'a',
      expectedVersion: 1,
    }),
    false,
  )
  assert.equal(
    await write({
      action: 'setValue',
      projectId: 'p',
      itemId: fresh,
      fieldId: 'priority',
      value: 'b',
      expectedVersion: 1,
    }),
    true,
  )
  assert.equal(await create({ projectId: 'p', title: 'New', requestId: 'new' }), fresh)
  const third = await create({ projectId: 'p', title: 'Third', requestId: 'third' })
  assert.ok(third)
  assert.equal((await values()).get(third)?.value, 'b')
  assert.equal(
    await write({ ...update, expectedVersion: 2, removeOptionIds: [], defaultOptionId: null }),
    true,
  )
  const fourth = await create({ projectId: 'p', title: 'Fourth', requestId: 'fourth' })
  assert.ok(fourth)
  assert.equal((await values()).get(fourth), undefined)
  assert.equal((await values()).get(third)?.value, 'b')
  assert.equal((await db.doc('issues/i').get()).get('closeReason'), null)
})

void test('matrix reads current assignments only for eligible sources and keeps the original item after label removal', async (t) => {
  const db = firestoreTest(t)
  const projects = firestoreProjects(db)
  const scope = { ownerId: 'actor', ownerVersion: null }
  await db.doc('users/actor').set({ displayName: 'actor' })
  const repo = db.doc('repositories/r')
  await repo.set({ ownerId: 'actor', name: 'r', nameKey: 'r', archived: false })
  const labelId = crypto.randomUUID()
  const copyOrigin = { labelId, templateKey: 'brief:a' }
  const target = { kind: 'issue', id: 'i' } as const
  await db
    .doc('issues/i')
    .set({ repositoryId: 'r', title: 'item', number: 1, closeReason: null, copyOrigin })
  const labels = firestoreClassifications(db, { ...scope, repositoryId: 'r', subject: 'actor' })
  const fields = { id: labelId, name: 'A', description: '', color: 'abcdef' }
  assert.ok(await labels.saveLabel({ ...fields, action: 'create', version: 0 }))
  await projects.create('actor', 'p', 'plan')
  assert.ok(await projects.issueItems('p', 'actor', scope).add('i'))
  const read = async () => {
    const data = v.parse(contract.output, {
      status: 'ok',
      projects: await projects.list('actor', 'actor'),
    })
    assert.equal(data.status, 'ok')
    return data.projects[0].items
  }
  const mapped = async () => {
    const [item] = await read()
    assert.ok(item.kind === 'issue')
    return item.workPosition
  }
  assert.equal(await mapped(), undefined)
  const assign = { id: labelId, target, action: 'assign' } as const
  assert.ok(await labels.saveLabel(assign))
  assert.deepEqual(await mapped(), { ...copyOrigin, labelName: 'A' })
  assert.ok(await labels.saveLabel({ ...fields, name: 'B', action: 'edit', version: 1 }))
  assert.equal((await mapped())?.labelName, 'B')
  assert.ok(await labels.saveLabel({ ...assign, action: 'unassign' }))
  assert.equal(await mapped(), undefined)
  assert.ok(await labels.saveLabel(assign))
  await repo.update({ ownerId: 'other', visibility: { visible: true, version: 1 } })
  assert.deepEqual(await read(), [])
  await repo.update({ ownerId: 'actor' })
  assert.equal((await mapped())?.labelName, 'B')
  assert.ok(await labels.saveLabel({ id: labelId, action: 'delete', version: 2 }))
  assert.equal(await mapped(), undefined)
})

void test('Graph is optional, bounded to project membership, reauthorized and keyed across repositories', async (t) => {
  const db = firestoreTest(t)
  const projects = firestoreProjects(db)
  const scope = { ownerId: 'actor', ownerVersion: null }
  await db.doc('users/actor').set({ displayName: 'actor' })
  await projects.create('actor', 'p', 'plan')
  const members = projects.issueItems('p', 'actor', scope)
  for (const id of ['a', 'b', 'c']) {
    await db
      .doc('repositories/' + id)
      .set({ ownerId: 'actor', name: id, nameKey: id, archived: false })
    await db.doc('issues/' + id).set({ repositoryId: id, title: id, number: 1, closeReason: null })
  }
  assert.ok(await members.add('a'))
  const selected = await members.add('b')
  assert.ok(selected)
  for (const target of ['b', 'c']) {
    await db.doc('issueRelations/' + target).set({
      sourceId: 'a',
      sourceRepositoryId: 'a',
      targetId: target,
      targetRepositoryId: target,
      kind: 'blocks',
    })
  }
  await db.doc('issueRelations/forged').set({
    sourceId: 'a',
    sourceRepositoryId: 'x',
    targetId: 'b',
    targetRepositoryId: 'b',
    kind: 'sub-issue',
  })
  const proof = { repositoryId: 'a', issueId: 'a', fileId: 'document', revisionId: 'rev' }
  await db
    .doc('fileRevisions/rev')
    .set({ repositoryId: 'a', fileId: 'document', version: 1, title: 'Pinned' })
  await db.doc('issueEvidence/good').set(proof)
  await db.doc('issueEvidence/wrong').set({ ...proof, fileId: 'detached' })
  const [regular] = await projects.list('actor', 'actor')
  assert.ok(regular.items.every((item) => !('graph' in item)))
  const selection = { projectNumber: regular.number, graph: true } as const
  assert.ok(v.safeParse(contract.input, selection).success)
  assert.ok(!v.safeParse(contract.input, { graph: true }).success)
  assert.ok(!v.safeParse(contract.input, { ...selection, summaryOnly: true }).success)
  const read = async () => {
    const response = v.parse(contract.output, {
      status: 'ok',
      projects: await projects.list('actor', 'actor', undefined, selection),
    })
    assert.equal(response.status, 'ok')
    const items = response.projects[0].items.filter((i) => i.kind === 'issue')
    assert.deepEqual(items.find((item) => item.issueId === 'a')?.graph?.evidence, [
      { fileId: 'document', revisionId: 'rev', version: 1, title: 'Pinned' },
    ])
    return items
      .map((i) => [i.issueId, i.graph?.open, i.graph?.outgoing] as const)
      .sort(([a], [b]) => a.localeCompare(b))
  }
  assert.deepEqual(await read(), [
    ['a', true, [{ targetId: 'b', kind: 'blocks' }]],
    ['b', true, []],
  ])
  await db.doc('projects/p/items/' + selected).update({ archived: true })
  assert.deepEqual(await read(), [['a', true, []]])
  await db.doc('projects/p/items/' + selected).update({ archived: false })
  await db
    .doc('repositories/b')
    .update({ ownerId: 'other', visibility: { visible: true, version: 1 } })
  assert.deepEqual(await read(), [['a', true, []]])
  await db.doc('issues/a').update({ closeReason: 'completed' })
  assert.deepEqual(await read(), [['a', false, []]])
})
