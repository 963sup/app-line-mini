import * as v from 'valibot'
import { performTask } from '../../src/bootstrap/operations/project/task/task.server.ts'
import {
  contract as taskContract,
  type TaskRequest,
} from '../../src/contexts/project/contracts/operations/task/task.contract.ts'
import { firestoreProjects } from '../../src/bootstrap/dependencies/project/firestore/project.server.ts'
import { performCalendarEntry } from '../../src/bootstrap/operations/schedule/calendar-entry/calendar-entry.server.ts'
import { nativeTools } from '../../src/bootstrap/operations/tools/native.server.ts'
import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { randomBytes, randomUUID } from 'node:crypto'
import { performFollowUp } from '../../src/bootstrap/operations/automation/follow-up.server.ts'
import { performAnnouncement } from '../../src/bootstrap/operations/content/announcement.server.ts'
import { performExpenseClaim } from '../../src/bootstrap/operations/finance/expense-claim.server.ts'
import { performKnowledgeEntry } from '../../src/bootstrap/operations/knowledge/knowledge-entry.server.ts'
import { performAppointment } from '../../src/bootstrap/operations/schedule/appointment.server.ts'
import { adminFirestore } from '../../src/infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { lineIdentity } from '../../src/bootstrap/operations/account/line-identity.server.ts'
import { POST as appointmentHttp } from '../../src/routes/api/handlers/schedule/appointment.http.server.ts'
import { POST as financeHttp } from '../../src/routes/api/handlers/finance/expense-claim.http.server.ts'
import { POST as announcementHttp } from '../../src/routes/api/handlers/content/announcement.http.server.ts'
import { emulatorIdToken } from '../support/firebase-auth.ts'
import { firestoreTest } from '../support/firestore.ts'

const ownerId = 'organization:team'
const target = { ownerId, repositoryId: 'source', id: 'new-record' }
const owner = { subject: 'owner' }
const reviewer = { subject: 'reviewer' }
const reader = { subject: 'reader' }
const outsider = { subject: 'outsider' }
const evidence = { fileId: 'file', revisionId: 'revision' }

async function authenticatedContextActor() {
  const channel = 'context-activation'
  const lineUser = 'U' + randomBytes(16).toString('hex')
  const subject = await lineIdentity.registerVerifiedLineIdentity(channel, lineUser)
  const token = await lineIdentity.tokenForRegisteredLineUser(channel, lineUser)
  assert.ok(subject && token)
  const { idToken } = await emulatorIdToken(token)
  return {
    subject,
    send(handler: typeof appointmentHttp, path: string, input: object) {
      return handler({
        request: new Request('https://fixture.test' + path, {
          method: 'POST',
          headers: { origin: 'https://fixture.test', authorization: 'Bearer ' + idToken },
          body: JSON.stringify(input),
        }),
      })
    },
  }
}

test('Content HTTP 個人公告跨來源收件、逐人已讀及撤權', async () => {
  const publisher = await authenticatedContextActor()
  const reader = await authenticatedContextActor()
  const other = await authenticatedContextActor()
  const db = adminFirestore()
  const first = { ownerId: publisher.subject, repositoryId: randomUUID(), id: 'announcement' }
  const second = { ownerId: reader.subject, repositoryId: randomUUID(), id: 'announcement' }
  const firstSource = db.collection('repositories').doc(first.repositoryId)
  await firstSource.set({
    ownerId: first.ownerId,
    name: '第一來源',
    visibility: 'private',
    directReaders: [reader.subject],
    directRoles: [{ uid: reader.subject, role: 'read' }],
  })
  await db
    .collection('repositories')
    .doc(second.repositoryId)
    .set({ ownerId: second.ownerId, name: '第二來源', visibility: 'private' })
  const send = (actor: typeof publisher, input: object) =>
    actor.send(announcementHttp, '/api/content/announcements', {
      ...input,
      expectedSubject: actor.subject,
    })
  assert.equal(
    (await send(publisher, { ...first, action: 'publish', title: '第一公告', body: '第一內容' }))
      .status,
    200,
  )
  assert.equal(
    (await send(reader, { ...second, action: 'publish', title: '第二公告', body: '第二內容' }))
      .status,
    200,
  )
  async function inbox(actor: typeof publisher) {
    const response = await send(actor, { action: 'inbox' })
    assert.equal(response.status, 200)
    return (await response.json()).announcements as { repositoryId: string; read: boolean }[]
  }
  const initial = await inbox(reader)
  assert.deepEqual(
    initial.map(({ repositoryId }) => repositoryId).sort(),
    [first.repositoryId, second.repositoryId].sort(),
  )
  assert.ok(initial.every(({ read }) => !read))
  const mark = { ...first, action: 'markRead', version: 1 }
  assert.equal((await send(other, mark)).status, 404)
  assert.equal((await send(reader, { ...mark, version: 2 })).status, 409)
  assert.equal((await send(reader, mark)).status, 200)
  assert.equal(
    (await inbox(reader)).find(({ repositoryId }) => repositoryId === first.repositoryId)?.read,
    true,
  )
  assert.equal(
    (await inbox(publisher)).find(({ repositoryId }) => repositoryId === first.repositoryId)?.read,
    false,
  )
  await firstSource.update({ directRoles: [] })
  assert.equal((await send(reader, mark)).status, 404)
  assert.deepEqual(
    (await inbox(reader)).map(({ repositoryId }) => repositoryId),
    [second.repositoryId],
  )
})

test('Finance HTTP 個人草稿固定收據與承擔方，獨立審核後本人可查進度', async () => {
  const submitter = await authenticatedContextActor()
  const reviewer = await authenticatedContextActor()
  const other = await authenticatedContextActor()
  const id = randomUUID()
  const payerId = 'organization:' + randomUUID()
  const payer = adminFirestore().collection('accounts').doc(payerId)
  await payer.set({
    name: '付款組織',
    version: 1,
    members: [submitter.subject, reviewer.subject],
    directOwners: [reviewer.subject],
  })
  const send = (actor: typeof submitter, input: object) =>
    actor.send(financeHttp, '/api/finance/claims', { id, ...input, expectedSubject: actor.subject })
  const save = { action: 'saveDraft', title: '交通費', amount: '42.25', currency: 'USD' }
  assert.equal((await send(submitter, save)).status, 200)
  assert.equal((await send(submitter, { ...save, action: 'createDraft' })).status, 409)
  assert.equal((await send(submitter, { ...save, action: 'updateDraft' })).status, 400)
  const updated = await send(submitter, { ...save, action: 'updateDraft', version: 1 })
  assert.equal(updated.status, 200)
  assert.equal((await updated.json()).draft.version, 2)
  assert.equal((await send(submitter, { ...save, action: 'updateDraft', version: 1 })).status, 409)
  const submit = { action: 'submitPersonal', version: 3, payerId }
  assert.equal((await send(submitter, { ...submit, payerId: undefined })).status, 400)
  assert.equal((await send(submitter, { ...submit, version: 2 })).status, 400)
  const receipt = {
    name: 'receipt.pdf',
    mediaType: 'application/pdf',
    data: Buffer.from('%PDF-1.4\n%%EOF').toString('base64'),
  }
  const attach = { action: 'attachReceipt', version: 2, receipt }
  assert.equal((await send(other, attach)).status, 404)
  const attached = await send(submitter, attach)
  assert.equal(attached.status, 200)
  const { draft } = await attached.json()
  assert.equal(draft.receipt.name, receipt.name)
  assert.equal(
    (await send(submitter, { ...submit, payerId: 'organization:' + randomUUID() })).status,
    403,
  )
  const submitted = await send(submitter, submit)
  assert.equal(submitted.status, 200)
  const { record } = await submitted.json()
  assert.equal(record.payerId, payerId)
  assert.equal(record.amount, 4225)
  assert.equal(record.state, 'pending')
  assert.equal(record.evidence.revisionId, draft.receipt.revisionId)
  assert.deepEqual(await (await send(submitter, submit)).json(), { status: 'ok', record })
  const review = {
    action: 'reviewPersonal',
    submitter: submitter.subject,
    version: 1,
    decision: 'approve',
  }
  assert.equal((await send(submitter, review)).status, 403)
  assert.equal((await send(other, review)).status, 403)
  const approved = await send(reviewer, {
    action: 'approvePersonal',
    submitter: submitter.subject,
    version: 1,
  })
  assert.equal(approved.status, 200)
  assert.equal((await approved.json()).record.state, 'approved')
  assert.equal(
    (await send(reviewer, { action: 'rejectPersonal', submitter: submitter.subject, version: 1 }))
      .status,
    409,
  )
  const view = await (await send(submitter, { action: 'personal' })).json()
  assert.deepEqual(view.drafts, [])
  assert.equal(view.claims[0].state, 'approved')
  assert.deepEqual((await (await send(other, { action: 'personal' })).json()).claims, [])

  const rejectedId = randomUUID()
  const created = await send(submitter, { ...save, id: rejectedId, action: 'createDraft' })
  assert.equal(created.status, 200)
  assert.equal((await send(submitter, { ...attach, id: rejectedId, version: 1 })).status, 200)
  assert.equal((await send(submitter, { ...submit, id: rejectedId, version: 2 })).status, 200)
  const rejected = await send(reviewer, {
    id: rejectedId,
    action: 'rejectPersonal',
    submitter: submitter.subject,
    version: 1,
  })
  assert.equal(rejected.status, 200)
  assert.equal((await rejected.json()).record.state, 'rejected')
})

async function organization(t: TestContext) {
  const db = firestoreTest(t)
  const repository = { ownerId, visibility: 'private', name: 'Source', archived: false }
  await Promise.all([
    db.doc('accounts/' + ownerId).set({
      members: [owner.subject, reviewer.subject, reader.subject],
      directOwners: [owner.subject, reviewer.subject],
      version: 1,
    }),
    db.doc('repositories/source').set({ ...repository, directReaders: [reader.subject] }),
    db.doc('repositories/destination').set({ ...repository, name: 'Destination' }),
    db
      .doc('repositories/foreign')
      .set({ ...repository, ownerId: 'other', directReaders: [owner.subject] }),
    db.doc('fileRevisions/revision').set({ repositoryId: 'source', fileId: 'file', version: 1 }),
  ])
  return db
}

test('Tools 個人待辦能完成、重新開啟及刪除，且限制為本人', async (t) => {
  const db = firestoreTest(t)
  const scope = { kind: 'task', subject: owner.subject, ownerId: owner.subject } as const
  const target = { ...scope, id: 'personal-todo' }
  const create = { ...target, action: 'create', title: '待辦', date: null } as const
  assert.equal((await nativeTools(owner, create, db)).status, 'ok')
  assert.equal(
    (await nativeTools(reader, { ...create, subject: reader.subject }, db)).status,
    'not-found',
  )
  const list = async () => {
    const result = await nativeTools(owner, { ...scope, action: 'list' }, db)
    assert.ok(result.status === 'ok' && 'rows' in result && result.rows)
    return result.rows
  }
  assert.deepEqual(await list(), [
    { id: target.id, title: create.title, date: null, completed: false },
  ])
  const edit = {
    ...target,
    action: 'edit',
    title: '已修改',
    date: null,
    expectedTitle: create.title,
    expectedDate: null,
  } as const
  assert.equal((await nativeTools(owner, edit, db)).status, 'ok')
  assert.equal((await nativeTools(owner, { ...target, action: 'complete' }, db)).status, 'ok')
  assert.equal((await list())[0]?.completed, true)
  assert.equal((await nativeTools(owner, { ...target, action: 'reopen' }, db)).status, 'ok')
  assert.deepEqual(await list(), [
    { id: target.id, title: edit.title, date: null, completed: false },
  ])
  assert.equal((await nativeTools(owner, { ...target, action: 'delete' }, db)).status, 'ok')
  assert.notEqual((await nativeTools(owner, create, db)).status, 'ok')
  assert.deepEqual(await list(), [])
})

test('personal task handover atomically retires the old authority and creates one authorized Draft Issue', async (t) => {
  const db = firestoreTest(t)
  const projects = firestoreProjects(db)
  const subject = owner.subject
  await Promise.all([
    db.doc('users/' + subject).set({ displayName: 'Owner' }),
    db.doc('users/' + reader.subject).set({ displayName: 'Reader' }),
  ])
  assert.ok(await projects.create(subject, 'p', 'Planning'))
  assert.ok(await projects.create(subject, 'q', 'Other planning'))
  assert.ok(await projects.create(reader.subject, 'foreign', 'Private'))
  const date = { id: 'due', name: 'Due', kind: 'date', options: [], version: 1 }
  await db.doc('projects/p/fields/due').set(date)
  await db.doc('projects/p/fields/status').update({ defaultOptionId: 'done' })
  const base = { subject, ownerId: subject, id: 'task' }
  const create = { ...base, action: 'create', title: 'Original task', date: '2027-02-01' } as const
  const move = {
    ...base,
    action: 'move-to-project',
    projectId: 'p',
    dateFieldId: 'due',
    expectedTitle: create.title,
    expectedDate: create.date,
  } as const
  const run = async (input: TaskRequest, actor = owner) =>
    v.parse(
      taskContract.outputFor(input),
      await performTask(actor, v.parse(taskContract.input, input), db),
    )
  const list = () => run({ subject, ownerId: subject, action: 'list' })
  assert.equal((await run(create)).status, 'ok')
  assert.equal(v.safeParse(taskContract.input, { ...move, repositoryId: 'r' }).success, false)
  assert.equal((await run({ ...move, subject: reader.subject }, reader)).status, 'not-found')
  assert.equal((await run(move, reader)).status, 'forbidden')
  for (const rejected of [
    { ...move, projectId: 'foreign' },
    { ...move, projectId: 'missing' },
    { ...move, dateFieldId: 'status' },
    { ...move, dateFieldId: null },
    { ...move, expectedTitle: 'Stale' },
    { ...move, expectedDate: '2027-03-01' },
  ])
    assert.equal((await run(rejected)).status, 'conflict')
  assert.equal((await db.collection('projects/p/items').get()).size, 0)
  const before = await list()
  assert.ok('rows' in before && before.rows.length === 1)
  const [first, replay] = await Promise.all([run(move), run(move)])
  assert.ok(first.status === 'ok' && 'itemId' in first)
  assert.deepEqual(first, replay)
  const itemId = first.itemId
  const after = await list()
  assert.ok('rows' in after && after.rows.length === 0)
  const [project] = await projects.list(subject, subject, undefined, { projectNumber: 1 })
  assert.deepEqual(project?.items, [
    {
      id: itemId,
      kind: 'draft',
      title: create.title,
      fieldValues: [
        { fieldId: 'status', value: 'todo', version: 1 },
        { fieldId: 'due', value: create.date, version: 1 },
      ],
    },
  ])
  assert.equal((await db.collection('projectTasks').get()).size, 1)
  assert.equal((await db.collection('projects/p/items').get()).size, 1)
  assert.notEqual((await run(create)).status, 'ok')
  assert.notEqual((await run({ ...base, action: 'complete' })).status, 'ok')
  assert.notEqual((await run({ ...base, action: 'reopen' })).status, 'ok')
  assert.notEqual((await run({ ...base, action: 'delete' })).status, 'ok')
  assert.equal((await run({ ...move, projectId: 'q' })).status, 'conflict')
  const write = projects.writeDraft({ ownerId: subject, ownerVersion: null })
  assert.equal(
    await write({
      action: 'edit',
      projectId: 'p',
      itemId,
      expectedVersion: 0,
      title: 'Only draft changes',
      body: '',
    }),
    true,
  )
  assert.deepEqual(await run(move), first)
  assert.equal(await write({ action: 'delete', projectId: 'p', itemId, expectedVersion: 1 }), true)
  assert.equal((await run(move)).status, 'conflict')
  const [final] = await projects.list(subject, subject, undefined, { projectNumber: 1 })
  assert.deepEqual(final?.items, [])
  assert.notEqual((await run(create)).status, 'ok')
})

test('handover refuses completed tasks, closed projects and competing destinations without partial writes', async (t) => {
  const db = firestoreTest(t)
  const projects = firestoreProjects(db)
  const subject = owner.subject
  await db.doc('users/' + subject).set({ displayName: 'Owner' })
  await projects.create(subject, 'a', 'First')
  await projects.create(subject, 'b', 'Second')
  const run = (input: TaskRequest) => performTask(owner, input, db)
  const base = { subject, ownerId: subject, id: 'open' }
  const create = { ...base, action: 'create', title: 'Open', date: null } as const
  const move = {
    ...base,
    action: 'move-to-project',
    projectId: 'a',
    dateFieldId: null,
    expectedTitle: 'Open',
    expectedDate: null,
  } as const
  assert.equal((await run(create)).status, 'ok')
  assert.equal((await run({ ...base, action: 'complete' })).status, 'ok')
  assert.equal((await run(move)).status, 'conflict')
  assert.equal((await run({ ...base, action: 'reopen' })).status, 'ok')
  assert.equal(await projects.setClosed(subject, 'a', true, 0), true)
  assert.equal((await run(move)).status, 'conflict')
  assert.equal(await projects.setClosed(subject, 'a', false, 1), true)
  const outcomes = await Promise.all([run(move), run({ ...move, projectId: 'b' })])
  assert.deepEqual(outcomes.map((x) => x.status).sort(), ['conflict', 'ok'])
  const [a, b] = await projects.list(subject, subject)
  assert.equal((a?.items.length ?? 0) + (b?.items.length ?? 0), 1)
  assert.equal((await db.collection('projectTasks').get()).size, 1)
})

test('Tools 原生入口核對主體、來源隔離與歸屬世代', async (t) => {
  const db = await organization(t)
  const task = {
    ...target,
    kind: 'task',
    action: 'create',
    subject: owner.subject,
    title: '核對存貨',
    date: null,
  } as const
  assert.equal((await nativeTools(reader, task, db)).status, 'forbidden')
  assert.equal(
    (await nativeTools(reader, { ...task, subject: reader.subject }, db)).status,
    'forbidden',
  )
  assert.equal((await nativeTools(owner, task, db)).status, 'ok')
  assert.equal((await nativeTools(owner, task, db)).status, 'ok')
  const [stored] = (await db.collection('projectTasks').get()).docs
  assert.ok(stored)
  const change = { ...task, action: 'edit', expectedTitle: task.title, expectedDate: null } as const
  const outcomes = await Promise.all([
    nativeTools(owner, { ...change, title: '盤點材料' }, db),
    nativeTools(owner, { ...change, title: '核對工具' }, db),
  ])
  assert.deepEqual(outcomes.map(({ status }) => status).sort(), ['invalid', 'ok'])
  await stored.ref.update({
    source: { policyId: 'restricted', origin: 'message', id: 'message', version: 1 },
  })
  const list = { ...task, action: 'list' } as const
  const linked = await nativeTools(owner, list, db)
  assert.ok(linked.status === 'ok' && 'rows' in linked)
  assert.deepEqual(linked.rows, [])
  assert.equal((await nativeTools(owner, { ...task, action: 'complete' }, db)).status, 'forbidden')
  await db.doc('repositories/source').update({ ownerGeneration: 1 })
  const stale = await nativeTools(owner, list, db)
  assert.ok(stale.status === 'ok' && 'rows' in stale)
  assert.deepEqual(stale.rows, [])
  assert.equal((await nativeTools(owner, task, db)).status, 'forbidden')
})

test('Tools 清單依來源狀態隱藏取消行程及撤回公告', async (t) => {
  const db = await organization(t)
  const scope = { ...target, subject: owner.subject, title: '核對事項' }
  const event = { ...scope, id: 'event', kind: 'event', date: '2026-12-11' } as const
  const reminder = { ...event, id: 'reminder', kind: 'reminder' } as const
  const announcement = { ...scope, id: 'announcement', kind: 'announcement' } as const

  assert.equal((await nativeTools(owner, { ...event, action: 'create' }, db)).status, 'ok')
  assert.equal((await nativeTools(owner, { ...reminder, action: 'create' }, db)).status, 'ok')
  assert.equal(
    (await nativeTools(owner, { ...announcement, action: 'publish', body: '公告內容' }, db)).status,
    'ok',
  )

  async function ids(kind: typeof event.kind | typeof reminder.kind | typeof announcement.kind) {
    const result = await nativeTools(owner, { ...scope, kind, action: 'list' }, db)
    assert.ok(result.status === 'ok' && 'rows' in result)
    return result.rows?.map(({ id }) => id)
  }

  assert.deepEqual(await ids('event'), [event.id])
  assert.deepEqual(await ids('reminder'), [reminder.id])
  assert.deepEqual(await ids('announcement'), [announcement.id])
  const revise = {
    ...announcement,
    action: 'revise',
    version: 1,
    title: '更新公告',
    body: '修訂內文',
  } as const
  const list = { ...announcement, action: 'list' } as const
  assert.equal(
    (await nativeTools(reader, { ...revise, subject: reader.subject }, db)).status,
    'forbidden',
  )
  assert.equal((await nativeTools(owner, revise, db)).status, 'ok')
  assert.equal((await nativeTools(owner, { ...revise, body: '過期修訂' }, db)).status, 'conflict')
  const updated = await nativeTools(owner, list, db)
  assert.ok(updated.status === 'ok' && 'rows' in updated)
  assert.equal(typeof updated.rows[0]?.publishedAt, 'number')
  assert.deepEqual(
    updated.rows.map(({ publishedAt: _publishedAt, ...row }) => row),
    [{ id: announcement.id, title: revise.title, body: revise.body, version: 2 }],
  )
  assert.equal((await nativeTools(owner, { ...event, action: 'cancel' }, db)).status, 'ok')
  assert.equal(
    (await nativeTools(owner, { ...announcement, action: 'withdraw', version: 1 }, db)).status,
    'conflict',
  )
  assert.equal(
    (await nativeTools(owner, { ...announcement, action: 'withdraw', version: 2 }, db)).status,
    'ok',
  )
  assert.deepEqual(await ids('event'), [])
  assert.deepEqual(await ids('reminder'), [reminder.id])
  assert.deepEqual(await ids('announcement'), [])
})

test('Tools 保留封存提示及日曆拒絕優先順序', async (t) => {
  const db = await organization(t)
  const event = {
    ...target,
    subject: owner.subject,
    title: '項目',
    kind: 'event',
    date: '2026-12-11',
  } as const
  assert.equal((await nativeTools(owner, { ...event, action: 'create' }, db)).status, 'ok')
  await db.doc('repositories/source').update({ archived: true })

  const list = await nativeTools(owner, { ...event, action: 'list' }, db)
  assert.ok(list.status === 'ok' && 'canWrite' in list)
  assert.equal(list.canWrite, false)
  assert.equal((await nativeTools(owner, { ...event, action: 'cancel' }, db)).status, 'forbidden')
  assert.equal(
    (await nativeTools(owner, { ...event, action: 'cancel', kind: 'reminder' }, db)).status,
    'not-found',
  )
  assert.equal(
    (await nativeTools(owner, { ...event, action: 'create', kind: 'reminder', date: null }, db))
      .status,
    'invalid',
  )
  const records = await db.collection('scheduleCalendarEntries').get()
  assert.equal(records.size, 1)
  assert.equal(records.docs[0]?.get('cancelledAt'), undefined)
})

test('Schedule 原子提交改期；撤權、過期版次與取消保護同一行程', async (t) => {
  const db = await organization(t)
  const schedule = {
    ...target,
    action: 'schedule',
    title: '協調會議',
    startsAt: Date.UTC(2026, 11, 15, 23, 30),
    endsAt: Date.UTC(2026, 11, 16, 0, 30),
  } as const
  assert.equal((await performAppointment(reader, schedule, db)).status, 'forbidden')
  assert.equal((await db.collection('scheduleAppointments').get()).size, 0)
  assert.equal((await performAppointment(owner, schedule, db)).status, 'ok')
  assert.equal((await performAppointment(owner, schedule, db)).status, 'ok')
  const first = await performAppointment(reader, { ...target, action: 'read' }, db)
  assert.ok(first.status === 'ok')
  assert.deepEqual(
    [first.record.startsAt, first.record.endsAt],
    [schedule.startsAt, schedule.endsAt],
  )
  const move = {
    ...target,
    action: 'reschedule',
    version: 1,
    startsAt: schedule.endsAt,
    endsAt: schedule.endsAt + 1000,
  } as const
  const results = await Promise.all([
    performAppointment(owner, move, db),
    performAppointment(reviewer, move, db),
  ])
  assert.deepEqual(results.map(({ status }) => status).sort(), ['conflict', 'ok'])
  assert.equal(
    (await performAppointment(owner, { ...target, action: 'cancel', version: 2 }, db)).status,
    'ok',
  )
  assert.equal((await performAppointment(owner, { ...move, version: 3 }, db)).status, 'conflict')
  const cancelled = await performAppointment(reader, { ...target, action: 'read' }, db)
  assert.ok(cancelled.status === 'ok')
  assert.equal(cancelled.record.state, 'cancelled')
  assert.equal(
    (await performAppointment(outsider, { ...target, action: 'read' }, db)).status,
    'not-found',
  )
  const [record] = (await db.collection('scheduleAppointments').get()).docs
  assert.equal(record?.get('state'), 'cancelled')
  assert.equal(record?.get('version'), 3)
})

test('Content 撤回停止披露；來源授權撤銷時立即停止讀取', async (t) => {
  const db = await organization(t)
  const publish = { ...target, action: 'publish', title: '公告', body: '會議地點' } as const
  const read = { ...target, action: 'read' } as const
  assert.equal((await performAnnouncement(reader, publish, db)).status, 'forbidden')
  assert.equal((await performAnnouncement(owner, publish, db)).status, 'ok')
  assert.equal((await performAnnouncement(reader, read, db)).status, 'ok')
  await db
    .doc('accounts/' + ownerId)
    .update({ members: [owner.subject, reviewer.subject], version: 2 })
  assert.equal((await performAnnouncement(reader, read, db)).status, 'not-found')
  assert.deepEqual(
    await performAnnouncement(owner, { ...target, action: 'withdraw', version: 1 }, db),
    { status: 'ok' },
  )
  assert.equal((await performAnnouncement(owner, read, db)).status, 'not-found')
  assert.equal((await performAnnouncement(owner, publish, db)).status, 'conflict')
  const previous = { ...publish, id: 'previous-ownership' }
  assert.equal((await performAnnouncement(owner, previous, db)).status, 'ok')
  await db.doc('repositories/source').update({ ownerId: 'other', ownerGeneration: 1 })
  await db.doc('repositories/source').update({ ownerId, ownerGeneration: 2 })
  assert.equal(
    (await performAnnouncement(owner, { ...read, id: previous.id }, db)).status,
    'not-found',
  )
  assert.equal((await performAnnouncement(owner, previous, db)).status, 'not-found')
})

test('Knowledge 必須先驗證同庫固定證據；證據失效時停止披露且仍可撤回', async (t) => {
  const db = await organization(t)
  const draft = {
    ...target,
    action: 'draft',
    title: '處理方式',
    claim: '證據可重讀',
    evidence,
  } as const
  const read = { ...target, action: 'read' } as const
  await db.doc('fileRevisions/foreign').set({ repositoryId: 'foreign', fileId: 'file' })
  assert.equal(
    (
      await performKnowledgeEntry(
        owner,
        { ...draft, evidence: { ...evidence, revisionId: 'foreign' } },
        db,
      )
    ).status,
    'invalid',
  )
  assert.equal((await performKnowledgeEntry(owner, draft, db)).status, 'ok')
  assert.equal((await performKnowledgeEntry(owner, draft, db)).status, 'ok')
  assert.equal(
    (await performKnowledgeEntry(owner, { ...draft, claim: '另一主張' }, db)).status,
    'conflict',
  )
  assert.equal((await performKnowledgeEntry(reader, read, db)).status, 'not-found')
  assert.equal(
    (await performKnowledgeEntry(owner, { ...target, action: 'publish', version: 1 }, db)).status,
    'conflict',
  )
  const verify = { ...target, action: 'verify', version: 1 } as const
  assert.equal((await performKnowledgeEntry(reader, verify, db)).status, 'forbidden')
  const verification = await Promise.all([
    performKnowledgeEntry(owner, verify, db),
    performKnowledgeEntry(owner, verify, db),
  ])
  assert.deepEqual(verification.map(({ status }) => status).sort(), ['conflict', 'ok'])
  assert.equal((await performKnowledgeEntry(reader, read, db)).status, 'not-found')
  assert.equal(
    (await performKnowledgeEntry(reviewer, { ...target, action: 'publish', version: 2 }, db))
      .status,
    'ok',
  )
  assert.equal((await performKnowledgeEntry(reader, read, db)).status, 'ok')
  const [record] = (await db.collection('knowledgeEntries').get()).docs
  assert.deepEqual(
    [record?.get('verifiedBy'), record?.get('publishedBy')],
    [owner.subject, reviewer.subject],
  )
  await db.doc('accounts/' + ownerId).update({ members: [owner.subject, reviewer.subject] })
  assert.equal((await performKnowledgeEntry(reader, read, db)).status, 'not-found')
  await db
    .doc('accounts/' + ownerId)
    .update({ members: [owner.subject, reviewer.subject, reader.subject] })
  await db.doc('fileRevisions/revision').delete()
  assert.equal((await performKnowledgeEntry(reader, read, db)).status, 'not-found')
  assert.deepEqual(
    await performKnowledgeEntry(owner, { ...target, action: 'withdraw', version: 3 }, db),
    { status: 'ok' },
  )
  await db.doc('fileRevisions/revision').set({ repositoryId: 'source', fileId: 'file', version: 1 })
  assert.equal((await performKnowledgeEntry(reader, read, db)).status, 'not-found')
  await db.doc('repositories/source').update({ ownerId: 'other', ownerGeneration: 1 })
  await db.doc('repositories/source').update({ ownerId, ownerGeneration: 2 })
  assert.equal((await performKnowledgeEntry(owner, draft, db)).status, 'not-found')
})

test('Finance 只能由另一位組織 Owner 核銷；原幣、金額及固定收據維持原值', async (t) => {
  const db = await organization(t)
  const submit = {
    ...target,
    action: 'submit',
    description: '運送費用',
    amount: 12345,
    currency: 'JPY',
    evidence,
  } as const
  const approve = { ...target, action: 'approve', version: 1 } as const
  assert.equal((await performExpenseClaim(owner, { ...submit, amount: 0 }, db)).status, 'conflict')
  assert.equal((await performExpenseClaim(owner, submit, db)).status, 'ok')
  assert.equal(
    (await performExpenseClaim(reader, { ...target, action: 'read' }, db)).status,
    'not-found',
  )
  async function listedClaims(subject: string) {
    const page = await nativeTools(
      { subject },
      { ...target, kind: 'expense', action: 'list', subject },
      db,
    )
    assert.ok(page.status === 'ok' && 'rows' in page)
    return page.rows.map(({ id, expense }) => ({ id, canReview: expense?.canReview }))
  }
  assert.deepEqual(await listedClaims(owner.subject), [{ id: target.id, canReview: false }])
  assert.deepEqual(await listedClaims(reviewer.subject), [{ id: target.id, canReview: true }])
  assert.deepEqual(await listedClaims(reader.subject), [])
  assert.equal((await performExpenseClaim(owner, approve, db)).status, 'conflict')
  assert.equal((await performExpenseClaim(reader, approve, db)).status, 'forbidden')
  assert.equal((await performExpenseClaim(reviewer, approve, db)).status, 'ok')
  assert.equal(
    (await performExpenseClaim(reviewer, { ...approve, action: 'reject', version: 2 }, db)).status,
    'conflict',
  )
  const [record] = (await db.collection('financeExpenseClaims').get()).docs
  assert.deepEqual(
    [
      record?.get('state'),
      record?.get('reviewer'),
      record?.get('currency'),
      record?.get('amount'),
      record?.get('evidence'),
    ],
    ['approved', reviewer.subject, 'JPY', 12345, evidence],
  )
  const pending = { ...submit, id: 'pending-claim' }
  assert.equal((await performExpenseClaim(owner, pending, db)).status, 'ok')
  assert.equal((await performExpenseClaim(owner, pending, db)).status, 'ok')
  await db.doc('fileRevisions/revision').delete()
  const reviewPending = { ...approve, id: pending.id }
  assert.equal((await performExpenseClaim(reviewer, reviewPending, db)).status, 'invalid')
  const reject = { ...reviewPending, action: 'reject' } as const
  const rejected = await performExpenseClaim(reviewer, reject, db)
  assert.ok(rejected.status === 'ok' && rejected.record.state === 'rejected')
  assert.deepEqual(rejected.record.evidence, evidence)
  assert.equal(rejected.record.amount, pending.amount)
  assert.equal((await performExpenseClaim(reviewer, reject, db)).status, 'conflict')
  assert.deepEqual(await listedClaims(reviewer.subject), [])
  assert.equal(
    (await performExpenseClaim(reviewer, { ...target, action: 'read' }, db)).status,
    'not-found',
  )
})

test('Automation 兩端授權及關閉來源是必要條件；並發重送只成立一個 Issue 和 Run', async (t) => {
  const db = await organization(t)
  const run = {
    ownerId,
    id: 'intent',
    sourceRepositoryId: 'source',
    sourceIssueId: 'origin',
    destinationRepositoryId: 'destination',
    title: '後續工作',
    action: 'run',
  } as const
  await db
    .doc('issues/origin')
    .set({ repositoryId: 'source', number: 1, title: '來源', version: 1, closeReason: null })
  assert.equal((await performFollowUp(owner, run, db)).status, 'conflict')
  await db.doc('issues/origin').update({ closeReason: 'completed' })
  assert.equal((await performFollowUp(reader, run, db)).status, 'forbidden')
  assert.equal(
    (await performFollowUp(owner, { ...run, destinationRepositoryId: 'foreign' }, db)).status,
    'not-found',
  )
  await db.doc('repositories/destination').update({ archived: true })
  assert.equal((await performFollowUp(owner, run, db)).status, 'forbidden')
  assert.equal((await db.collection('automationFollowUpRuns').get()).size, 0)
  await db.doc('repositories/destination').update({ archived: false })
  const results = await Promise.all([
    performFollowUp(owner, run, db),
    performFollowUp(owner, run, db),
  ])
  assert.ok(results.every((result) => result.status === 'ok'))
  assert.deepEqual(results[0], results[1])
  assert.equal((await performFollowUp(owner, { ...run, title: '不同意圖' }, db)).status, 'conflict')
  assert.equal((await db.collection('automationFollowUpRuns').get()).size, 1)
  assert.equal(
    (await db.collection('issues').where('repositoryId', '==', 'destination').get()).size,
    1,
  )
  const read = { ...run, action: 'read' } as const
  await db.doc('issues/origin').update({ closeReason: null })
  await db.doc('repositories/destination').update({ archived: true })
  await db.doc('accounts/' + ownerId).update({ directOwners: [reviewer.subject], version: 2 })
  assert.deepEqual(await performFollowUp(owner, read, db), results[0])
  assert.deepEqual(await performFollowUp(owner, run, db), results[0])
  assert.equal((await performFollowUp(owner, { ...run, title: '不同意圖' }, db)).status, 'conflict')
  assert.equal((await performFollowUp(reviewer, read, db)).status, 'conflict')
  assert.equal((await performFollowUp(owner, { ...run, id: 'new-intent' }, db)).status, 'forbidden')
  await db
    .doc('accounts/' + ownerId)
    .update({ members: [reviewer.subject, reader.subject], version: 3 })
  assert.equal((await performFollowUp(owner, read, db)).status, 'forbidden')
  assert.equal((await performFollowUp(owner, run, db)).status, 'forbidden')
  assert.equal((await db.collection('automationFollowUpRuns').get()).size, 1)
  await db.doc('accounts/' + ownerId).update({
    members: [owner.subject, reviewer.subject, reader.subject],
    directOwners: [owner.subject, reviewer.subject],
    version: 4,
  })
  await db.doc('repositories/source').update({ ownerId: 'other', ownerGeneration: 1 })
  assert.equal((await performFollowUp(owner, { ...run, action: 'read' }, db)).status, 'not-found')
  await db.doc('repositories/source').update({ ownerId, ownerGeneration: 2 })
  assert.equal((await performFollowUp(owner, run, db)).status, 'not-found')
  assert.equal(
    (await db.collection('issues').where('repositoryId', '==', 'destination').get()).size,
    1,
  )
})

test('Content HTTP 使用正式身分邊界與輸出契約完成發布和讀取', async () => {
  const channel = 'context-activation'
  const lineUser = 'U' + randomBytes(16).toString('hex')
  const uid = await lineIdentity.registerVerifiedLineIdentity(channel, lineUser)
  const token = await lineIdentity.tokenForRegisteredLineUser(channel, lineUser)
  assert.ok(uid && token)
  const { idToken } = await emulatorIdToken(token)
  const repositoryId = randomUUID()
  await adminFirestore()
    .doc('repositories/' + repositoryId)
    .set({
      ownerId: uid,
      name: '公告來源',
      archived: false,
    })
  const record = { ownerId: uid, repositoryId, id: 'initial' }
  const publish = { ...record, action: 'publish', title: ' 公告 ', body: '內文' }
  const url = 'https://fixture.test/api/content/announcements'
  const send = (body: object, authorized: boolean) =>
    announcementHttp({
      request: new Request(url, {
        method: 'POST',
        headers: {
          origin: 'https://fixture.test',
          ...(authorized && { authorization: 'Bearer ' + idToken }),
        },
        body: JSON.stringify(body),
      }),
    })
  assert.equal((await send(publish, false)).status, 401)
  const response = await send(publish, true)
  assert.equal(response.status, 200)
  const expected = {
    status: 'ok',
    record: { id: 'initial', version: 1, title: '公告', body: '內文', state: 'published' },
  }
  assert.deepEqual(await response.json(), expected)
  assert.deepEqual(await (await send({ ...record, action: 'read' }, true)).json(), expected)
})

test('Schedule HTTP 個人行程建立、修改、取消與清單互相一致', async () => {
  async function login() {
    const channel = 'context-activation'
    const lineUser = 'U' + randomBytes(16).toString('hex')
    const ownerId = await lineIdentity.registerVerifiedLineIdentity(channel, lineUser)
    const token = await lineIdentity.tokenForRegisteredLineUser(channel, lineUser)
    assert.ok(ownerId && token)
    const { idToken } = await emulatorIdToken(token)
    return {
      ownerId,
      async send(input: object) {
        const response = await appointmentHttp({
          request: new Request('https://fixture.test/api/schedule/appointments', {
            method: 'POST',
            headers: { origin: 'https://fixture.test', authorization: 'Bearer ' + idToken },
            body: JSON.stringify(input),
          }),
        })
        return response.json()
      },
    }
  }
  const actor = await login()
  const other = await login()
  const target = { ownerId: actor.ownerId, id: 'appointment' }
  const startsAt = Date.UTC(2027, 0, 1, 23, 30)
  const endsAt = startsAt + 3_600_000
  const create = { ...target, action: 'schedule', title: '原訂行程', startsAt, endsAt }
  const initial = await actor.send(create)
  assert.equal(initial.status, 'ok')
  assert.equal(initial.record.version, 1)
  assert.deepEqual(await actor.send(create), initial)
  assert.equal((await other.send({ ...target, action: 'read' })).status, 'not-found')
  assert.equal((await other.send(create)).status, 'not-found')
  assert.deepEqual(await other.send({ action: 'list' }), { status: 'ok', appointments: [] })

  const edit = { ...target, action: 'reschedule', version: 1, title: '新行程', startsAt, endsAt }
  const updated = await actor.send(edit)
  assert.equal(updated.record.title, '新行程')
  assert.equal(updated.record.version, 2)
  assert.equal((await actor.send(edit)).status, 'conflict')
  const cancelled = await actor.send({ ...target, action: 'cancel', version: 2 })
  assert.equal(cancelled.record.state, 'cancelled')
  assert.equal(cancelled.record.version, 3)
  assert.deepEqual(await actor.send({ ...target, action: 'read' }), cancelled)
  assert.deepEqual(await actor.send({ action: 'list' }), {
    status: 'ok',
    appointments: [cancelled.record],
  })
})

test('Schedule HTTP 跨個人及組織庫議程逐筆查權、去重並讀取目前版次', async () => {
  const channel = 'context-activation'
  const lineUser = 'U' + randomBytes(16).toString('hex')
  const uid = await lineIdentity.registerVerifiedLineIdentity(channel, lineUser)
  const token = await lineIdentity.tokenForRegisteredLineUser(channel, lineUser)
  assert.ok(uid && token)
  const { idToken } = await emulatorIdToken(token)
  const db = adminFirestore()
  const organization = 'organization:' + randomUUID()
  const personal = { ownerId: uid, repositoryId: randomUUID(), id: 'meeting' }
  const shared = { ownerId: organization, repositoryId: randomUUID(), id: 'meeting' }
  const account = db.doc('accounts/' + organization)
  const sharedRepo = db.doc('repositories/' + shared.repositoryId)
  await Promise.all([
    account.set({ version: 1, members: [uid], directOwners: [uid] }),
    sharedRepo.set({ ownerId: organization, name: '組織庫', visibility: 'private' }),
    db.doc('repositories/' + personal.repositoryId).set({
      ownerId: uid,
      name: '個人庫',
      visibility: 'private',
    }),
  ])
  const send = (command: object, authorized = true) =>
    appointmentHttp({
      request: new Request('https://fixture.test/api/schedule/appointments', {
        method: 'POST',
        headers: {
          origin: 'https://fixture.test',
          ...(authorized && { authorization: 'Bearer ' + idToken }),
        },
        body: JSON.stringify(command),
      }),
    })
  const start = Date.UTC(2026, 11, 16)
  const personalSlot = {
    ...personal,
    title: '個人行程',
    startsAt: start + 2000,
    endsAt: start + 3000,
  }
  const sharedSlot = { ...shared, title: '組織行程', startsAt: start, endsAt: start + 1000 }
  for (const slot of [personalSlot, sharedSlot]) {
    const response = await send({ ...slot, action: 'schedule' })
    assert.equal(response.status, 200)
    assert.equal((await response.json()).status, 'ok')
  }
  const agenda = {
    action: 'agenda',
    expectedSubject: uid,
    references: [personal, shared, personal, { ...shared, ownerId: uid }],
  }
  assert.equal((await send(agenda, false)).status, 401)
  async function entries() {
    const response = await send(agenda)
    assert.equal(response.status, 200)
    const body = await response.json()
    assert.equal(body.status, 'ok')
    return body.entries
  }
  const before = await entries()
  assert.deepEqual(
    before.map(({ repositoryId }: typeof shared) => repositoryId),
    [shared.repositoryId, personal.repositoryId],
  )
  const moved = await send({
    ...shared,
    action: 'reschedule',
    version: 1,
    startsAt: start + 4000,
    endsAt: start + 5000,
  })
  assert.equal((await moved.json()).status, 'ok')
  const after = await entries()
  assert.equal(after[0].repositoryId, personal.repositoryId)
  assert.equal(after[1].record.version, 2)
  await sharedRepo.update({ ownerGeneration: 1 })
  assert.deepEqual(await entries(), [before[1]])
  await sharedRepo.update({ ownerGeneration: 0 })
  await account.update({ version: 2, members: [], directOwners: [] })
  assert.deepEqual(await entries(), [before[1]])
  const cancelled = await send({ ...personal, action: 'cancel', version: 1 })
  assert.equal((await cancelled.json()).status, 'ok')
  assert.deepEqual(await entries(), [])
  const historical = await send({ ...personal, action: 'read' })
  assert.equal((await historical.json()).record.state, 'cancelled')
})

test('Finance 與 Content HTTP 聚合沿用各來源讀權及當前記錄', async () => {
  const channel = 'context-activation'
  const lineUser = 'U' + randomBytes(16).toString('hex')
  const uid = await lineIdentity.registerVerifiedLineIdentity(channel, lineUser)
  const token = await lineIdentity.tokenForRegisteredLineUser(channel, lineUser)
  assert.ok(uid && token)
  const { idToken } = await emulatorIdToken(token)
  const db = adminFirestore()
  const organization = 'organization:' + randomUUID()
  const orgReviewer = 'reviewer-' + randomUUID()
  const shared = { ownerId: organization, repositoryId: randomUUID(), id: 'one' }
  const second = { ...shared, repositoryId: randomUUID() }
  const personal = { ownerId: uid, repositoryId: randomUUID(), id: 'one' }
  const org = db.doc('accounts/' + organization)
  await org.set({ version: 1, members: [uid, orgReviewer], directOwners: [uid, orgReviewer] })
  await Promise.all(
    [shared, second, personal].map((ref) =>
      db.doc('repositories/' + ref.repositoryId).set({
        ownerId: ref.ownerId,
        name: ref.repositoryId,
        visibility: 'private',
      }),
    ),
  )
  const send = (handler: typeof financeHttp, path: string, input: object, authorized = true) =>
    handler({
      request: new Request('https://fixture.test' + path, {
        method: 'POST',
        headers: {
          origin: 'https://fixture.test',
          ...(authorized && { authorization: 'Bearer ' + idToken }),
        },
        body: JSON.stringify(input),
      }),
    })
  const finance = (input: object, authorized = true) =>
    send(financeHttp, '/api/finance/claims', input, authorized)
  const content = (input: object, authorized = true) =>
    send(announcementHttp, '/api/content/announcements', input, authorized)

  const receipts = []
  const large = Number.MAX_SAFE_INTEGER
  const usd = { ...shared, id: 'usd' }
  const pending = { ...second, id: 'pending' }
  for (const [ref, currency, amount] of [
    [shared, 'TWD', large],
    [second, 'TWD', large],
    [usd, 'USD', 100],
    [pending, 'USD', 500],
  ] as const) {
    const receipt = { fileId: randomUUID(), revisionId: randomUUID() }
    receipts.push(receipt)
    await db.doc('fileRevisions/' + receipt.revisionId).set({
      repositoryId: ref.repositoryId,
      fileId: receipt.fileId,
      version: 1,
    })
    const submitted = await finance({
      ...ref,
      action: 'submit',
      description: '差旅費',
      currency,
      amount,
      evidence: receipt,
    })
    assert.equal((await submitted.json()).status, 'ok')
    if (ref !== pending) {
      const result = await performExpenseClaim(
        { subject: orgReviewer },
        {
          ...ref,
          action: 'approve',
          version: 1,
        },
        db,
      )
      assert.equal(result.status, 'ok')
    }
  }
  for (const ref of [shared, personal]) {
    const published = await content({ ...ref, action: 'publish', title: ref.ownerId, body: '內文' })
    assert.equal((await published.json()).status, 'ok')
  }

  const summary = {
    action: 'summarize',
    references: [shared, second, usd, pending, shared, personal],
  }
  const feed = {
    action: 'feed',
    references: [shared, personal, shared, { ...shared, ownerId: uid }],
  }
  assert.equal((await finance(summary, false)).status, 401)
  assert.equal((await content(feed, false)).status, 401)
  assert.equal((await finance({ ...summary, references: Array(31).fill(shared) })).status, 400)
  assert.equal((await content({ ...feed, references: Array(31).fill(shared) })).status, 400)
  const expectedTwd = { currency: 'TWD', count: 2, minorUnits: (BigInt(large) * 2n).toString() }
  const expectedUsd = { currency: 'USD', count: 1, minorUnits: '100' }
  assert.deepEqual(await (await finance(summary)).json(), {
    status: 'ok',
    totals: [expectedTwd, expectedUsd],
  })
  const before = await (await content(feed)).json()
  assert.deepEqual(
    before.entries.map(({ ownerId }: typeof shared) => ownerId),
    [organization, uid],
  )
  assert.equal(
    (await (await content({ ...shared, action: 'withdraw', version: 1 })).json()).status,
    'ok',
  )
  assert.deepEqual(await (await content(feed)).json(), {
    status: 'ok',
    entries: [before.entries[1]],
  })
  await db.doc('fileRevisions/' + receipts[0]!.revisionId).delete()
  assert.deepEqual(await (await finance(summary)).json(), {
    status: 'ok',
    totals: [{ ...expectedTwd, count: 1, minorUnits: String(large) }, expectedUsd],
  })
  await org.update({ version: 2, members: [orgReviewer], directOwners: [orgReviewer] })
  assert.deepEqual(await (await finance(summary)).json(), { status: 'ok', totals: [] })
  assert.deepEqual(await (await content(feed)).json(), {
    status: 'ok',
    entries: [before.entries[1]],
  })
})

test('直接行程與提醒的全部七個具名命令，在同一來源交易核對當前狀態', async (t) => {
  const db = await organization(t)
  const scope = { ...target, subject: owner.subject }
  const event = { ...scope, id: 'event-atomic', kind: 'event' as const }
  const reminder = { ...scope, id: 'reminder-atomic', kind: 'reminder' as const }
  const cancelReminder = { ...reminder, id: 'cancel-reminder' }
  const send = (input: Parameters<typeof performCalendarEntry>[1]) =>
    performCalendarEntry(owner, input, db)
  const date = '2026-12-11',
    nextDate = '2026-12-12',
    title = 'Plan'
  for (const input of [event, reminder, cancelReminder])
    assert.equal((await send({ ...input, action: 'create', title, date })).status, 'ok')
  const snapshot = async () =>
    (await db.collection('scheduleCalendarEntries').get()).docs.map((doc) => [doc.id, doc.data()])
  const before = await snapshot()
  assert.notEqual(
    (
      await send({
        ...event,
        action: 'reschedule',
        title,
        date: nextDate,
        expectedDate: null,
        expectedTitle: title,
      })
    ).status,
    'ok',
  )
  assert.deepEqual(await snapshot(), before)
  for (const input of [event, reminder]) {
    const change = {
      ...input,
      action: 'reschedule' as const,
      title,
      date: nextDate,
      expectedTitle: title,
      expectedDate: date,
    }
    assert.equal((await send(change)).status, 'ok')
    assert.equal((await send(change)).status, 'ok')
  }
  assert.equal((await send({ ...event, action: 'cancel' })).status, 'ok')
  assert.equal((await send({ ...cancelReminder, action: 'cancel' })).status, 'ok')
  assert.equal((await send({ ...reminder, action: 'complete' })).status, 'ok')
  const completed = await snapshot()
  assert.notEqual((await send({ ...reminder, action: 'cancel' })).status, 'ok')
  assert.notEqual((await send({ ...cancelReminder, action: 'complete' })).status, 'ok')
  assert.deepEqual(await snapshot(), completed)
  assert.equal(completed.length, 3)
})
