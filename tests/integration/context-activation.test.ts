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
  assert.deepEqual(updated.rows, [
    { id: announcement.id, title: revise.title, body: revise.body, version: 2 },
  ])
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
