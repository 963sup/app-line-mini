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
