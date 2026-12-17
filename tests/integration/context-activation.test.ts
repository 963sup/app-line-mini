import { prepareExpenseReceipt } from '../../src/infrastructure/persistence/resource/firestore/expense-receipt.server.ts'
import {
  listUserExpenses,
  userExpense,
} from '../../src/infrastructure/persistence/resource/firestore/user-expense.server.ts'
import { adminFirestore, firestoreUnitOfWork } from '../../src/infrastructure/index.server.ts'
import { POST as followUpHttp } from '../../src/routes/api/handlers/repository/issue/follow-up.http.server.ts'
import * as v from 'valibot'
import { performTask } from '../../src/bootstrap/operations/project/index.server.ts'
import { contract as taskContract } from '../../src/contexts/project/contracts/operations/task/task.contract.ts'
import type { TaskRequest } from '../../src/contexts/project/contracts/operations/task/task.contract.ts'
import { firestoreProjects } from '../../src/bootstrap/dependencies/project/firestore/project.server.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import type { TestContext } from 'node:test'
import type { Transaction as FirestoreTransaction } from 'firebase-admin/firestore'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { performFollowUp } from '../../src/bootstrap/operations/repository/index.server.ts'
import {
  performAnnouncement,
  performAnnouncementList,
  performKnowledgeEntry,
} from '../../src/bootstrap/operations/content/index.server.ts'
import {
  performExpenseClaim,
  performExpenseClaimList,
} from '../../src/bootstrap/operations/finance/index.server.ts'
import { POST as knowledgeHttp } from '../../src/routes/api/handlers/content/knowledge-entry.http.server.ts'
import { lineIdentity } from '../../src/bootstrap/operations/account/line-identity.server.ts'
import { POST as financeHttp } from '../../src/routes/api/handlers/finance/expense-claim.http.server.ts'
import { POST as announcementHttp } from '../../src/routes/api/handlers/content/announcement.http.server.ts'
import { emulatorIdToken } from '../support/firebase-auth.ts'
import { firestoreTest } from '../support/firestore.ts'

const ownerId = 'organization:team'
const target = { ownerId, repositoryId: 'source', id: 'new-record' }
const owner = { subject: 'owner' }
const reviewer = { subject: 'reviewer' }
const reader = { subject: 'reader' }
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
    send(handler: typeof announcementHttp, path: string, input: object) {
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

void test('Content HTTP 個人公告跨來源收件、逐人已讀及撤權', async () => {
  const publisher = await authenticatedContextActor()
  const currentReader = await authenticatedContextActor()
  const other = await authenticatedContextActor()
  const db = adminFirestore()
  const first = { ownerId: publisher.subject, repositoryId: randomUUID(), id: 'announcement' }
  const second = { ownerId: currentReader.subject, repositoryId: randomUUID(), id: 'announcement' }
  const firstSource = db.collection('repositories').doc(first.repositoryId)
  await firstSource.set({
    ownerId: first.ownerId,
    name: '第一來源',
    visibility: 'private',
    directReaders: [currentReader.subject],
    directRoles: [{ uid: currentReader.subject, role: 'read' }],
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
    (
      await send(currentReader, {
        ...second,
        action: 'publish',
        title: '第二公告',
        body: '第二內容',
      })
    ).status,
    200,
  )
  async function inbox(actor: typeof publisher) {
    const response = await send(actor, { action: 'inbox' })
    assert.equal(response.status, 200)
    return (await response.json()).announcements as Array<{ repositoryId: string; read: boolean }>
  }
  const initial = await inbox(currentReader)
  assert.deepEqual(
    initial.map(({ repositoryId }) => repositoryId).sort(),
    [first.repositoryId, second.repositoryId].sort(),
  )
  assert.ok(initial.every(({ read }) => !read))
  const mark = { ...first, action: 'markRead', version: 1 }
  assert.equal((await send(other, mark)).status, 404)
  assert.equal((await send(currentReader, { ...mark, version: 2 })).status, 409)
  assert.equal((await send(currentReader, mark)).status, 200)
  assert.equal(
    (await inbox(currentReader)).find(({ repositoryId }) => repositoryId === first.repositoryId)
      ?.read,
    true,
  )
  assert.equal(
    (await inbox(publisher)).find(({ repositoryId }) => repositoryId === first.repositoryId)?.read,
    false,
  )
  const revision = { ...first, action: 'revise', version: 1, title: '修訂公告', body: '修訂內容' }
  assert.equal((await send(publisher, revision)).status, 200)
  assert.equal((await send(currentReader, mark)).status, 409)
  assert.equal(
    (await inbox(currentReader)).find(({ repositoryId }) => repositoryId === first.repositoryId)
      ?.read,
    false,
  )
  const markCurrent = { ...mark, version: 2 }
  assert.equal((await send(currentReader, markCurrent)).status, 200)
  await firstSource.update({ directRoles: [] })
  assert.equal((await send(currentReader, markCurrent)).status, 404)
  assert.equal((await send(currentReader, mark)).status, 404)
  assert.deepEqual(
    (await inbox(currentReader)).map(({ repositoryId }) => repositoryId),
    [second.repositoryId],
  )
  assert.equal((await send(publisher, { ...first, action: 'withdraw', version: 2 })).status, 200)
  assert.equal((await send(publisher, markCurrent)).status, 404)
  assert.deepEqual(await inbox(publisher), [])
})

void test('Content HTTP 公告收件完整預算及批次收據：500 完整、501 明確拒絕', async (t) => {
  const actor = await authenticatedContextActor()
  const db = adminFirestore()
  const { Timestamp, Transaction, QuerySnapshot } = await import('firebase-admin/firestore')
  const sources = [randomUUID(), randomUUID()]
  const key = (repositoryId: string, id: string) =>
    createHash('sha256')
      .update(JSON.stringify([actor.subject, repositoryId, id]))
      .digest('hex')
  for (const repositoryId of sources) {
    await db
      .doc('repositories/' + repositoryId)
      .set({ ownerId: actor.subject, name: repositoryId, visibility: 'private' })
    const batch = db.batch()
    for (let i = 0; i < 250; i++) {
      const id = 'a' + i
      batch.set(db.collection('contentAnnouncements').doc(key(repositoryId, id)), {
        ownerId: actor.subject,
        repositoryId,
        ownerGeneration: 0,
        id,
        title: id,
        body: id,
        version: 1,
        state: 'published',
        publication: new Timestamp(1700000000 + i, 0),
      })
    }
    await batch.commit()
  }
  let announcementReads = 0
  let receiptBatches = 0
  let receiptRows = 0
  let receiptPointReads = 0
  const get = Object.getOwnPropertyDescriptor(Transaction.prototype, 'get')!.value
  const getAll = Object.getOwnPropertyDescriptor(Transaction.prototype, 'getAll')!.value
  t.mock.method(
    Transaction.prototype,
    'get',
    async function (this: FirestoreTransaction, ...args: Array<unknown>) {
      const result = await Reflect.apply(get, this, args)
      if (
        result instanceof QuerySnapshot &&
        result.docs[0]?.ref.parent.id === 'contentAnnouncements'
      )
        announcementReads += result.size
      if (
        (result as { ref?: { parent?: { id?: string } } }).ref?.parent?.id === 'notificationThreads'
      )
        receiptPointReads++
      return result
    },
  )
  t.mock.method(
    Transaction.prototype,
    'getAll',
    async function (this: FirestoreTransaction, ...args: Array<unknown>) {
      const result = await Reflect.apply(getAll, this, args)
      assert.ok(Array.isArray(result))
      if (result[0]?.ref.parent.id === 'notificationThreads') {
        receiptBatches++
        receiptRows += result.length
      }
      return result
    },
  )
  const read = () =>
    actor.send(announcementHttp, '/api/content/announcements', {
      action: 'inbox',
      expectedSubject: actor.subject,
    })
  const first = await read()
  assert.equal(first.status, 200)
  const { announcements } = (await first.json()) as {
    announcements: Array<{ repositoryId: string; id: string; read: boolean }>
  }
  assert.equal(announcements.length, 500)
  assert.equal(
    new Set(announcements.map((row) => JSON.stringify([row.repositoryId, row.id]))).size,
    500,
  )
  assert.ok(announcements.every((row) => !row.read))
  assert.equal(announcements[0].id, 'a249')
  assert.equal(announcements.at(-1)?.id, 'a0')
  console.log('announcement inbox complete', {
    announcementReads,
    receiptBatches,
    receiptRows,
    receiptPointReads,
  })
  assert.equal(announcementReads, 500)
  assert.equal(receiptRows, 500)
  assert.equal(receiptBatches, 5)
  assert.equal(receiptPointReads, 0)
  await db
    .collection('contentAnnouncements')
    .doc(key(sources[1], 'overflow'))
    .set({
      ownerId: actor.subject,
      repositoryId: sources[1],
      ownerGeneration: 0,
      id: 'overflow',
      title: 'overflow',
      body: 'overflow',
      version: 1,
      state: 'published',
      publication: new Timestamp(1700001000, 0),
    })
  announcementReads = receiptBatches = receiptRows = receiptPointReads = 0
  const overflow = await read()
  assert.equal(overflow.status, 422)
  assert.deepEqual(await overflow.json(), { status: 'limit' })
  assert.equal(announcementReads, 501)
  assert.equal(receiptBatches + receiptPointReads, 0)
})

void test('個人草稿及收據共同回滾，離開交易後不能重用原寫入能力', async (t) => {
  const db = firestoreTest(t)
  const actor = randomUUID()
  const id = randomUUID()
  const work = firestoreUnitOfWork(db)
  let expired!: () => void
  let revisionId!: string
  await assert.rejects(
    work.run(async (scope) => {
      const store = userExpense(scope, actor, id)
      assert.equal(await store.draft.read(), undefined)
      const attach = prepareExpenseReceipt(scope, actor, id, {
        name: 'receipt.pdf',
        mediaType: 'application/pdf',
        data: Buffer.from('%PDF-1.4\n%%EOF').toString('base64'),
      })
      assert.ok(attach)
      const receipt = attach()
      revisionId = receipt.revisionId
      store.draft.save({
        sourceSubject: actor,
        id,
        title: '交通費',
        amount: '42.25',
        currency: 'USD',
        state: 'awaiting-evidence',
        version: 1,
        receipt,
      })
      expired = () => {
        assert.throws(attach, /交易範圍已結束/)
        assert.throws(() => store.draft.remove(), /交易範圍已結束/)
      }
      throw Error('rollback personal expense')
    }),
    /rollback personal expense/,
  )
  await work.run(async (scope) => {
    expired()
    assert.deepEqual(await listUserExpenses(scope, actor), [])
  })
  assert.equal((await db.collection('fileRevisions').doc(revisionId).get()).exists, false)
})

void test('Finance HTTP 個人草稿固定收據與承擔方，獨立審核後本人可查進度', async () => {
  const submitter = await authenticatedContextActor()
  const currentReviewer = await authenticatedContextActor()
  const other = await authenticatedContextActor()
  const id = randomUUID()
  const payerId = 'organization:' + randomUUID()
  const payer = adminFirestore().collection('accounts').doc(payerId)
  await payer.set({
    name: '付款組織',
    version: 1,
    members: [submitter.subject, currentReviewer.subject],
    directOwners: [currentReviewer.subject],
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
  const [original] = (
    await adminFirestore()
      .collection('financeExpenseClaims')
      .where('userId', '==', submitter.subject)
      .get()
  ).docs
  const version = Number.MAX_SAFE_INTEGER
  const exhausted = await original.ref.update({ 'draft.version': version })
  assert.equal((await send(submitter, { ...attach, version })).status, 409)
  assert.equal((await send(submitter, { ...save, action: 'updateDraft', version })).status, 409)
  assert.ok((await original.ref.get()).updateTime?.isEqual(exhausted.writeTime))
  await original.ref.set(original.data())
  assert.equal(
    (await send(submitter, { ...submit, payerId: 'organization:' + randomUUID() })).status,
    403,
  )
  const stale = { ...submit, version: 2 }
  assert.equal((await send(submitter, stale)).status, 409)
  const submitted = await send(submitter, submit)
  assert.equal(submitted.status, 200)
  const { record } = await submitted.json()
  assert.equal((await send(submitter, stale)).status, 409)
  assert.equal((await send(submitter, { ...submit, version: 99 })).status, 409)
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
  const approved = await send(currentReviewer, {
    action: 'approvePersonal',
    submitter: submitter.subject,
    version: 1,
  })
  assert.equal(approved.status, 200)
  assert.equal((await approved.json()).record.state, 'approved')
  assert.equal((await send(submitter, stale)).status, 409)
  assert.equal((await (await send(submitter, submit)).json()).record.state, 'approved')
  assert.equal(
    (
      await send(currentReviewer, {
        action: 'rejectPersonal',
        submitter: submitter.subject,
        version: 1,
      })
    ).status,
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
  const rejected = await send(currentReviewer, {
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

void test('Project 個人待辦能完成、重新開啟及刪除，且限制為本人', async (t) => {
  const db = firestoreTest(t)
  const scope = { subject: owner.subject, ownerId: owner.subject } as const
  const currentTarget = { ...scope, id: 'personal-todo' }
  const create = { ...currentTarget, action: 'create', title: '待辦', date: null } as const
  assert.equal((await performTask(owner, create, db)).status, 'ok')
  assert.equal(
    (await performTask(reader, { ...create, subject: reader.subject }, db)).status,
    'not-found',
  )
  const list = async () => {
    const result = await performTask(owner, { ...scope, action: 'list' }, db)
    assert.ok(result.status === 'ok' && 'rows' in result && result.rows)
    return result.rows
  }
  assert.deepEqual(await list(), [
    { id: currentTarget.id, title: create.title, date: null, completed: false },
  ])
  const edit = {
    ...currentTarget,
    action: 'edit',
    title: '已修改',
    date: null,
    expectedTitle: create.title,
    expectedDate: null,
  } as const
  assert.equal((await performTask(owner, edit, db)).status, 'ok')
  assert.equal(
    (await performTask(owner, { ...currentTarget, action: 'complete' }, db)).status,
    'ok',
  )
  assert.equal((await list())[0]?.completed, true)
  assert.equal((await performTask(owner, { ...currentTarget, action: 'reopen' }, db)).status, 'ok')
  assert.deepEqual(await list(), [
    { id: currentTarget.id, title: edit.title, date: null, completed: false },
  ])
  assert.equal((await performTask(owner, { ...currentTarget, action: 'delete' }, db)).status, 'ok')
  assert.notEqual((await performTask(owner, create, db)).status, 'ok')
  assert.deepEqual(await list(), [])
})

void test('personal task handover atomically retires the old authority and creates one authorized Draft Issue', async (t) => {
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
  assert.deepEqual(project.items, [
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
  assert.deepEqual(final.items, [])
  assert.notEqual((await run(create)).status, 'ok')
})

void test('handover refuses completed tasks, closed projects and competing destinations without partial writes', async (t) => {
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
  assert.equal(a.items.length + b.items.length, 1)
  assert.equal((await db.collection('projectTasks').get()).size, 1)
})

void test('Project 待辦操作核對主體、來源隔離與歸屬世代', async (t) => {
  const db = await organization(t)
  const task = {
    ...target,
    action: 'create',
    subject: owner.subject,
    title: '核對存貨',
    date: null,
  } as const
  assert.equal((await performTask(reader, task, db)).status, 'forbidden')
  assert.equal(
    (await performTask(reader, { ...task, subject: reader.subject }, db)).status,
    'forbidden',
  )
  assert.equal((await performTask(owner, task, db)).status, 'ok')
  assert.equal((await performTask(owner, task, db)).status, 'ok')
  const [stored] = (await db.collection('projectTasks').get()).docs
  assert.ok(stored)
  const change = { ...task, action: 'edit', expectedTitle: task.title, expectedDate: null } as const
  const outcomes = await Promise.all([
    performTask(owner, { ...change, title: '盤點材料' }, db),
    performTask(owner, { ...change, title: '核對工具' }, db),
  ])
  assert.deepEqual(outcomes.map(({ status }) => status).sort(), ['invalid', 'ok'])
  await stored.ref.update({
    source: { policyId: 'restricted', origin: 'message', id: 'message', version: 1 },
  })
  const list = { ...task, action: 'list' } as const
  const linked = await performTask(owner, list, db)
  assert.ok(linked.status === 'ok' && 'rows' in linked)
  assert.deepEqual(linked.rows, [])
  assert.equal((await performTask(owner, { ...task, action: 'complete' }, db)).status, 'forbidden')
  await db.doc('repositories/source').update({ ownerGeneration: 1 })
  const stale = await performTask(owner, list, db)
  assert.ok(stale.status === 'ok' && 'rows' in stale)
  assert.deepEqual(stale.rows, [])
  assert.equal((await performTask(owner, task, db)).status, 'forbidden')
})

void test('Content 公告清單依來源狀態隱藏撤回公告', async (t) => {
  const db = await organization(t)
  const scope = { ...target, subject: owner.subject, title: '核對事項' }
  const announcement = { ...scope, id: 'announcement' } as const

  assert.equal(
    (await performAnnouncement(owner, { ...announcement, action: 'publish', body: '公告內容' }, db))
      .status,
    'ok',
  )

  async function ids() {
    const result = await performAnnouncementList(owner, scope, db)
    assert.ok(result.status === 'ok' && 'rows' in result)
    return result.rows.map(({ id }) => id)
  }

  assert.deepEqual(await ids(), [announcement.id])
  const revise = {
    ...announcement,
    action: 'revise',
    version: 1,
    title: '更新公告',
    body: '修訂內文',
  } as const
  const list = announcement
  assert.equal((await performAnnouncement(reader, revise, db)).status, 'forbidden')
  assert.equal((await performAnnouncement(owner, revise, db)).status, 'ok')
  assert.equal(
    (await performAnnouncement(owner, { ...revise, body: '過期修訂' }, db)).status,
    'conflict',
  )
  const updated = await performAnnouncementList(owner, list, db)
  assert.ok(updated.status === 'ok' && 'rows' in updated)
  assert.equal(typeof updated.rows[0]?.publishedAt, 'number')
  assert.deepEqual(
    updated.rows.map(({ publishedAt: _publishedAt, ...row }) => row),
    [{ id: announcement.id, title: revise.title, body: revise.body, version: 2 }],
  )
  assert.equal(
    (await performAnnouncement(owner, { ...announcement, action: 'withdraw', version: 1 }, db))
      .status,
    'conflict',
  )
  assert.equal(
    (await performAnnouncement(owner, { ...announcement, action: 'withdraw', version: 2 }, db))
      .status,
    'ok',
  )
  assert.deepEqual(await ids(), [])
})

void test('Content 公告游標拒絕無效續頁，保留有效舊游標及撤回後的續頁', async (t) => {
  const db = await organization(t)
  const input = { ownerId, repositoryId: 'source', subject: owner.subject }
  const key = (id: string) =>
    createHash('sha256')
      .update(JSON.stringify([ownerId, 'source', id]))
      .digest('hex')
  const { Timestamp } = await import('firebase-admin/firestore')
  const batch = db.batch()
  for (let i = 0; i < 27; i++) {
    const id = 'announcement-' + i
    batch.set(db.collection('contentAnnouncements').doc(key(id)), {
      ...target,
      id,
      ownerGeneration: 0,
      state: 'published',
      version: 1,
      title: id,
      body: id,
      publication: new Timestamp(1700000000, i * 1000),
    })
  }
  await batch.commit()
  const first = await performAnnouncementList(owner, input, db)
  assert.ok(first.status === 'ok' && first.nextCursor)
  assert.equal(first.rows.length, 25)
  const second = await performAnnouncementList(owner, { ...input, cursor: first.nextCursor }, db)
  assert.ok(second.status === 'ok')
  assert.equal(second.rows.length, 2)
  assert.equal(second.nextCursor, null)
  assert.equal(new Set([...first.rows, ...second.rows].map((row) => row.id)).size, 27)
  for (const cursor of [
    '',
    'broken',
    '253402300800:0:' + 'a'.repeat(64),
    '0:1000000000:' + 'a'.repeat(64),
    'f'.repeat(64),
  ]) {
    assert.deepEqual(await performAnnouncementList(owner, { ...input, cursor }, db), {
      status: 'invalid',
    })
  }
  const legacy = key(first.rows[24].id)
  assert.deepEqual(await performAnnouncementList(owner, { ...input, cursor: legacy }, db), second)
  await db.collection('contentAnnouncements').doc(legacy).update({ state: 'withdrawn' })
  assert.deepEqual(
    await performAnnouncementList(owner, { ...input, cursor: first.nextCursor }, db),
    second,
  )
  const end = await performAnnouncementList(
    owner,
    { ...input, cursor: '0:0:' + '0'.repeat(64) },
    db,
  )
  assert.ok(end.status === 'ok')
  assert.deepEqual(end.rows, [])
  assert.equal(end.nextCursor, null)
  assert.deepEqual(await performAnnouncementList(reader, { ...input, cursor: 'broken' }, db), {
    status: 'forbidden',
  })
})

void test('Content 撤回停止披露；來源授權撤銷時立即停止讀取', async (t) => {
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

void test('Content HTTP 知識條目保留原端點、來源讀權與固定證據，不揭露內部決策者', async () => {
  const author = await authenticatedContextActor()
  const viewer = await authenticatedContextActor()
  const db = adminFirestore()
  const entry = { ownerId: author.subject, repositoryId: randomUUID(), id: randomUUID() }
  const ref = { fileId: randomUUID(), revisionId: randomUUID() }
  const source = db.doc('repositories/' + entry.repositoryId)
  await source.set({
    ownerId: author.subject,
    name: 'knowledge',
    visibility: 'private',
    directReaders: [viewer.subject],
    directRoles: [{ uid: viewer.subject, role: 'read' }],
  })
  await db
    .doc('fileRevisions/' + ref.revisionId)
    .set({ repositoryId: entry.repositoryId, fileId: ref.fileId, version: 1 })
  const send = (actor: typeof author, input: object) =>
    actor.send(knowledgeHttp, '/api/knowledge/entries', { ...entry, ...input })
  const draft = { action: 'draft', title: 'Title', claim: 'Claim', evidence: ref }
  assert.equal((await send(author, draft)).status, 200)
  assert.equal((await send(viewer, { action: 'read' })).status, 404)
  assert.equal((await send(viewer, { action: 'verify', version: 1 })).status, 403)
  assert.equal((await send(author, { action: 'verify', version: 1 })).status, 200)
  assert.equal((await send(author, { action: 'publish', version: 1 })).status, 409)
  assert.equal((await send(author, { action: 'publish', version: 2 })).status, 200)
  const response = await send(viewer, { action: 'read' })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    status: 'ok',
    record: {
      id: entry.id,
      title: draft.title,
      claim: draft.claim,
      evidence: ref,
      state: 'published',
      version: 3,
    },
  })
  await source.update({ archived: true })
  assert.equal((await send(author, { action: 'withdraw', version: 3 })).status, 403)
  await source.update({ archived: false })
  assert.deepEqual(await (await send(author, { action: 'withdraw', version: 3 })).json(), {
    status: 'ok',
  })
  assert.equal((await send(viewer, { action: 'read' })).status, 404)
})

void test('Content 知識條目必須先驗證同庫固定證據；證據失效時停止披露且仍可撤回', async (t) => {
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
    [record.get('verifiedBy'), record.get('publishedBy')],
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

void test('Finance 只能由另一位組織 Owner 核銷；原幣、金額及固定收據維持原值', async (t) => {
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
    const page = await performExpenseClaimList({ subject }, { ...target, subject }, db)
    assert.ok(page.status === 'ok' && 'rows' in page)
    return page.rows.map(({ id, expense }) => ({ id, canReview: expense.canReview }))
  }
  assert.deepEqual(await listedClaims(owner.subject), [{ id: target.id, canReview: false }])
  assert.deepEqual(await listedClaims(reviewer.subject), [{ id: target.id, canReview: true }])
  assert.deepEqual(await listedClaims(reader.subject), [])
  const [original] = (await db.collection('financeExpenseClaims').get()).docs
  const corrupted = await original.ref.update({ id: 'other' })
  assert.deepEqual(await listedClaims(reviewer.subject), [])
  assert.equal((await performExpenseClaim(reviewer, approve, db)).status, 'not-found')
  assert.ok((await original.ref.get()).updateTime?.isEqual(corrupted.writeTime))
  await original.ref.set(original.data())
  assert.equal((await performExpenseClaim(owner, approve, db)).status, 'conflict')
  assert.equal((await performExpenseClaim(reader, approve, db)).status, 'forbidden')
  assert.equal((await performExpenseClaim(reviewer, approve, db)).status, 'ok')
  assert.deepEqual(await listedClaims(reviewer.subject), [{ id: target.id, canReview: false }])
  assert.equal(
    (await performExpenseClaim(reviewer, { ...approve, action: 'reject', version: 2 }, db)).status,
    'conflict',
  )
  const [record] = (await db.collection('financeExpenseClaims').get()).docs
  assert.deepEqual(
    [
      record.get('state'),
      record.get('reviewer'),
      record.get('currency'),
      record.get('amount'),
      record.get('evidence'),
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

void test('Repository Issue 後續工作兩端授權及關閉來源是必要條件；並發重送只成立一個 Issue 和 Run', async (t) => {
  const db = await organization(t)
  const work = firestoreUnitOfWork(db)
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
  assert.equal((await performFollowUp(owner, run, work)).status, 'conflict')
  await db.doc('issues/origin').update({ closeReason: 'completed' })
  assert.equal((await performFollowUp(reader, run, work)).status, 'forbidden')
  assert.equal(
    (await performFollowUp(owner, { ...run, destinationRepositoryId: 'foreign' }, work)).status,
    'not-found',
  )
  await db.doc('repositories/destination').update({ archived: true })
  assert.equal((await performFollowUp(owner, run, work)).status, 'forbidden')
  assert.equal((await db.collection('automationFollowUpRuns').get()).size, 0)
  await db.doc('repositories/destination').update({ archived: false })
  // Abort after both writes have been staged. A retry must still allocate the first number.
  await assert.rejects(
    performFollowUp(owner, run, {
      run: (execute) =>
        work.run(async (scope) => {
          const result = await execute(scope)
          assert.equal((result as { status: string }).status, 'ok')
          throw new Error('abort follow-up')
        }),
    }),
    /abort follow-up/,
  )
  assert.equal((await db.collection('automationFollowUpRuns').get()).size, 0)
  assert.equal(
    (await db.collection('issues').where('repositoryId', '==', 'destination').get()).size,
    0,
  )
  const results = await Promise.all([
    performFollowUp(owner, run, work),
    performFollowUp(owner, run, work),
  ])
  assert.ok(results.every((result) => result.status === 'ok'))
  assert.deepEqual(results[0], results[1])
  assert.equal(
    (await db.collection('issues').where('repositoryId', '==', 'destination').get()).docs[0].get(
      'number',
    ),
    1,
  )
  assert.equal(
    (await performFollowUp(owner, { ...run, title: '不同意圖' }, work)).status,
    'conflict',
  )
  assert.equal((await db.collection('automationFollowUpRuns').get()).size, 1)
  assert.equal(
    (await db.collection('issues').where('repositoryId', '==', 'destination').get()).size,
    1,
  )
  const read = { ...run, action: 'read' } as const
  await db.doc('issues/origin').update({ closeReason: null })
  await db.doc('repositories/destination').update({ archived: true })
  await db.doc('accounts/' + ownerId).update({ directOwners: [reviewer.subject], version: 2 })
  assert.deepEqual(await performFollowUp(owner, read, work), results[0])
  assert.deepEqual(await performFollowUp(owner, run, work), results[0])
  assert.equal(
    (await performFollowUp(owner, { ...run, title: '不同意圖' }, work)).status,
    'conflict',
  )
  assert.equal((await performFollowUp(reviewer, read, work)).status, 'conflict')
  assert.equal(
    (await performFollowUp(owner, { ...run, id: 'new-intent' }, work)).status,
    'forbidden',
  )
  await db
    .doc('accounts/' + ownerId)
    .update({ members: [reviewer.subject, reader.subject], version: 3 })
  assert.equal((await performFollowUp(owner, read, work)).status, 'forbidden')
  assert.equal((await performFollowUp(owner, run, work)).status, 'forbidden')
  assert.equal((await db.collection('automationFollowUpRuns').get()).size, 1)
  await db.doc('accounts/' + ownerId).update({
    members: [owner.subject, reviewer.subject, reader.subject],
    directOwners: [owner.subject, reviewer.subject],
    version: 4,
  })
  await db.doc('repositories/source').update({ ownerId: 'other', ownerGeneration: 1 })
  assert.equal((await performFollowUp(owner, { ...run, action: 'read' }, work)).status, 'not-found')
  await db.doc('repositories/source').update({ ownerId, ownerGeneration: 2 })
  assert.equal((await performFollowUp(owner, run, work)).status, 'not-found')
  assert.equal(
    (await db.collection('issues').where('repositoryId', '==', 'destination').get()).size,
    1,
  )
})

void test('Content HTTP 使用正式身分邊界與輸出契約完成發布和讀取', async () => {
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

void test('Finance 與 Content HTTP 聚合沿用各來源讀權及當前記錄', async () => {
  const channel = 'context-activation'
  const lineUser = 'U' + randomBytes(16).toString('hex')
  const uid = await lineIdentity.registerVerifiedLineIdentity(channel, lineUser)
  const token = await lineIdentity.tokenForRegisteredLineUser(channel, lineUser)
  assert.ok(uid && token)
  const { idToken } = await emulatorIdToken(token)
  const db = adminFirestore()
  const currentOrganization = 'organization:' + randomUUID()
  const orgReviewer = 'reviewer-' + randomUUID()
  const shared = { ownerId: currentOrganization, repositoryId: randomUUID(), id: 'one' }
  const second = { ...shared, repositoryId: randomUUID() }
  const personal = { ownerId: uid, repositoryId: randomUUID(), id: 'one' }
  const org = db.doc('accounts/' + currentOrganization)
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
    before.entries.map(({ ownerId: itemOwnerId }: typeof shared) => itemOwnerId),
    [currentOrganization, uid],
  )
  assert.equal(
    (await (await content({ ...shared, action: 'withdraw', version: 1 })).json()).status,
    'ok',
  )
  assert.deepEqual(await (await content(feed)).json(), {
    status: 'ok',
    entries: [before.entries[1]],
  })
  await db.doc('fileRevisions/' + receipts[0].revisionId).delete()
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

void test('後續工作 HTTP 保留舊收據與鍵，重讀及重送無寫入，目的庫移轉後拒絕', async () => {
  const actor = await authenticatedContextActor()
  const db = adminFirestore()
  const sourceRepositoryId = randomUUID()
  const destinationRepositoryId = randomUUID()
  const sourceIssueId = randomUUID()
  const prior = {
    ownerId: actor.subject,
    sourceRepositoryId,
    destinationRepositoryId,
    sourceIssueId,
    id: randomUUID(),
    title: '舊意圖',
    actor: actor.subject,
    destinationIssueId: randomUUID(),
  }
  const repository = {
    ownerId: actor.subject,
    name: 'Private',
    visibility: 'private',
    archived: false,
  }
  const destination = db.doc('repositories/' + destinationRepositoryId)
  const key = createHash('sha256')
    .update(JSON.stringify([actor.subject, sourceRepositoryId, prior.id]))
    .digest('hex')
  const receipt = db.doc('automationFollowUpRuns/' + key)
  await Promise.all([
    db.doc('repositories/' + sourceRepositoryId).set({ ...repository, ownerGeneration: 2 }),
    destination.set({ ...repository, ownerGeneration: 3 }),
    db.doc('issues/' + sourceIssueId).set({
      repositoryId: sourceRepositoryId,
      number: 1,
      title: '已關閉',
      version: 1,
      closeReason: 'completed',
    }),
    db.doc('issues/' + prior.destinationIssueId).set({
      repositoryId: destinationRepositoryId,
      number: 1,
      title: prior.title,
      version: 1,
      closeReason: null,
    }),
    receipt.create({ ...prior, sourceGeneration: 2, destinationGeneration: 3 }),
  ])
  const original = await receipt.get()
  const send = async (action: 'run' | 'read', expectedStatus = 200) => {
    const response = await actor.send(followUpHttp, '/api/automation/follow-ups', {
      action,
      ownerId: actor.subject,
      sourceRepositoryId,
      sourceIssueId,
      destinationRepositoryId,
      id: prior.id,
      ...(action === 'run' ? { title: prior.title } : {}),
    })
    assert.equal(response.status, expectedStatus)
    return response.json()
  }
  assert.deepEqual(await send('read'), { status: 'ok', run: prior })
  assert.deepEqual(await send('run'), { status: 'ok', run: prior })
  await destination.update({ ownerGeneration: 4 })
  assert.deepEqual(await send('read', 404), { status: 'not-found' })
  assert.deepEqual(await send('run', 404), { status: 'not-found' })
  assert.deepEqual((await receipt.get()).updateTime, original.updateTime)
  assert.equal(
    (await db.collection('issues').where('repositoryId', '==', destinationRepositoryId).get()).size,
    1,
  )
})
