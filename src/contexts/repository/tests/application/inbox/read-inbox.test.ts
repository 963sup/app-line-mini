import { authorizePrivateActivity } from '../../../application/event-handlers/delivery/private-activity.ts'
import { transactionScopeBrand } from '../../../../../core/transaction/scope.ts'
import { collaborationFact } from '../../../application/event-handlers/inbox/receive-collaboration.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { safeParse } from 'valibot'
import { contract } from '../../../contracts/operations/inbox/read-inbox.contract.ts'
import { readInbox } from '../../../application/queries/inbox/read-inbox.ts'
import { inboxQueryIdentity } from '../../../contracts/operations/inbox/read-inbox.input.ts'
import { parseSetNoticeStateInput } from '../../../contracts/operations/inbox/set-notice-state.input.ts'

void test('收件匣無事件時為空；狀態變更需指定 Thread ID', async () => {
  assert.deepEqual(await readInbox(() => Promise.resolve({ notices: [], nextCursor: null })), {
    status: 'ok',
    notices: [],
    nextCursor: null,
  })
  assert.throws(() =>
    parseSetNoticeStateInput({
      subject: 'a',
      issueId: 'i',
      field: 'read',
      value: true,
      version: 1,
    }),
  )
})

void test('收件匣游標契約拒絕無法表示為 Firestore Timestamp 的秒數', () => {
  const cursor = {
    seconds: 253402300799,
    nanos: 999999999,
    occurredAt: 0,
    id: 'a'.repeat(64),
    scope: 'b'.repeat(64),
  }
  const accepts = (seconds: number) => {
    const value = { ...cursor, seconds }
    return [
      safeParse(contract.input, { subject: 'a', cursor: value }).success,
      safeParse(contract.output, { status: 'ok', notices: [], nextCursor: value }).success,
    ]
  }
  assert.deepEqual(accepts(0), [true, true])
  assert.deepEqual(accepts(253402300799), [true, true])
  assert.deepEqual(accepts(253402300800), [false, false])
  assert.deepEqual(accepts(Number.MAX_SAFE_INTEGER), [false, false])
  assert.deepEqual(accepts(-1), [false, false])
})

void test('收件匣游標必須包含查詢作用域識別', () => {
  const cursor = { seconds: 0, nanos: 0, occurredAt: 0, id: 'a'.repeat(64) }
  assert.equal(safeParse(contract.input, { subject: 'a', cursor }).success, false)
  assert.equal(
    safeParse(contract.input, { subject: 'a', cursor: { ...cursor, scope: 'invalid' } }).success,
    false,
  )
  assert.equal(
    safeParse(contract.input, { subject: 'a', cursor: { ...cursor, scope: 'b'.repeat(64) } })
      .success,
    true,
  )
})

void test('通知搜尋快取識別與合法 RPC 輸入分離，Unicode 正規化不縮減原始輸入容量', () => {
  const term = 'İ'.repeat(128)
  const parsed = safeParse(contract.input, { subject: 'u', term })
  assert.ok(parsed.success)
  assert.equal(parsed.output.term, term)
  assert.equal(inboxQueryIdentity('u', { term }).term, term.toLowerCase())
  assert.equal(safeParse(contract.input, { subject: 'u', term: term.toLowerCase() }).success, false)
  assert.notDeepEqual(
    inboxQueryIdentity('u', { term }),
    inboxQueryIdentity('u', { term: term.toLowerCase() }),
  )
})

void test('編輯已獨立通知的新提及者排除 Watch，舊事件無協作版次時不重造通知', () => {
  const event = {
    type: 'issue.edited',
    repositoryId: 'r',
    issueId: 'i',
    id: 'id',
    actorId: 'a',
    occurredAt: 0,
    number: 1,
    contentRevision: 2,
    titleChanged: false,
    bodyChanged: true,
    newMentionedUserIds: ['u'],
  } as const
  const edit = { ...event, newMentionedUserIds: ['u'] }
  assert.equal(collaborationFact(edit), undefined)
  const fact = collaborationFact({ ...edit, collaborationRevision: 1 })
  assert.deepEqual(fact?.excludedRecipientIds, ['u'])
  assert.equal(fact.resourceId, 'i')
})

void test('私訊重送重驗綁定世代、原收件人、來源及機器人，不得依舊收據放行', async () => {
  const scope = { [transactionScopeBrand]: true } as const
  const guard = { repositoryId: 'r', eventId: 'a'.repeat(64), observedAt: 1 }
  const event = {
    type: 'activity.checked-in',
    id: guard.eventId,
    repositoryId: 'r',
    ownerId: 'o',
    sessionId: 'b'.repeat(64),
    occurredAt: 3,
    actorId: 'u',
    privateResult: { ownerGeneration: 4 },
  } as const
  let checks = 0
  const authorize = (observedAt = 1, generation = 4, to = 'to', bot = 'bot') =>
    authorizePrivateActivity(guard, to, {
      snapshot: (read) => read(scope),
      event: () => Promise.resolve(event),
      access: () => Promise.resolve({ ownerGeneration: generation, archived: false }),
      destination: () => Promise.resolve({ to: 'to', observedAt, destination: 'bot' }),
      enabled: () => {
        checks++
        return Promise.resolve(true)
      },
      bot: () => Promise.resolve(bot),
    })
  assert.equal(await authorize(2), false)
  assert.equal(await authorize(1, 5), false)
  assert.equal(await authorize(1, 4, 'other'), false)
  assert.equal(checks, 0)
  assert.equal(await authorize(1, 4, 'to', 'other'), false)
  assert.equal(await authorize(), true)
})
