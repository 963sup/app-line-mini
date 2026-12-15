import assert from 'node:assert/strict'
import test from 'node:test'
import {
  checkInReceiptIntent,
  checkInReceiptStatus,
} from '../../domain/activity/check-in-receipt.ts'
import {
  activeCheckInSession,
  activeCheckInSource,
  checkInOutDecision,
} from '../../domain/activity/check-out.ts'
import type { ActiveCheckIn, CheckInSession } from '../../domain/activity/check-out.ts'

const pointer: ActiveCheckIn = {
  ownerId: 'organization:a',
  repositoryId: 'a',
  sessionId: 'session',
  ownerGeneration: 2,
}
const session: CheckInSession = {
  id: pointer.sessionId,
  subject: 'user',
  ownerGeneration: 2,
  checkedInAt: 100,
}

void test('全域簽到來源資格與世代失效不推定物理離開', () => {
  const source = { ownerGeneration: 2, archived: false }
  assert.equal(activeCheckInSource(pointer, source, false), true)
  assert.equal(activeCheckInSource(pointer, undefined, false), false)
  assert.equal(activeCheckInSource(pointer, { ...source, ownerGeneration: 3 }, true), false)
  assert.equal(activeCheckInSource(pointer, { ...source, archived: true }, false), false)
  assert.equal(activeCheckInSource(pointer, { ...source, archived: true }, true), true)
  assert.equal(activeCheckInSession(pointer, session, 'user'), session)
  assert.equal(activeCheckInSession(pointer, undefined, 'user'), undefined)
  assert.equal(activeCheckInSession(pointer, { ...session, id: 'other' }, 'user'), undefined)
  assert.equal(activeCheckInSession(pointer, session, 'other'), undefined)
  assert.equal(activeCheckInSession(pointer, { ...session, ownerGeneration: 1 }, 'user'), undefined)
  assert.equal(activeCheckInSession(pointer, { ...session, checkedOutAt: 110 }, 'user'), undefined)
})

void test('全域簽到與簽退只接受合法的配對狀態轉移', () => {
  const enter = { action: 'check-in' } as const
  const leave = { action: 'check-out', sessionId: session.id } as const
  const conflict = { status: 'conflict' }
  const here = { here: true, session }
  const elsewhere = { here: false, session }
  assert.deepEqual(checkInOutDecision(null, enter, 120), { status: 'ok', action: 'check-in' })
  for (const state of [undefined, here, elsewhere])
    assert.deepEqual(checkInOutDecision(state, enter, 120), conflict)
  for (const state of [null, undefined, elsewhere])
    assert.deepEqual(checkInOutDecision(state, leave, 120), conflict)
  assert.deepEqual(checkInOutDecision(here, { ...leave, sessionId: 'other' }, 120), conflict)
  assert.deepEqual(
    checkInOutDecision(here, { action: 'check-out', requestedAt: 99 }, 120),
    conflict,
  )
  assert.deepEqual(checkInOutDecision(here, leave, 120), {
    status: 'ok',
    action: 'check-out',
    session,
    checkedOutAt: 120,
  })
  assert.deepEqual(checkInOutDecision(here, { action: 'check-out', requestedAt: 100 }, 90), {
    status: 'ok',
    action: 'check-out',
    session,
    checkedOutAt: 100,
  })
})

void test('活動重送固定欄位順序，區分指定場次、群組時間與定位，另驗歸屬世代', () => {
  const encode = (parts: ReadonlyArray<string | number | null>) => JSON.stringify(parts)
  const enter = checkInReceiptIntent({ action: 'check-in' }, 0, encode)
  const exit = checkInReceiptIntent({ action: 'check-out', sessionId: 's' }, 0, encode)
  const group = checkInReceiptIntent({ action: 'check-out', requestedAt: 100 }, 0, encode)
  const located = checkInReceiptIntent(
    { action: 'check-in', location: { latitude: 25, longitude: 121, accuracy: 0, capturedAt: 90 } },
    0,
    encode,
  )
  assert.equal(enter.fingerprint, '["check-in",null,null,null,null,null,null]')
  assert.equal(exit.fingerprint, '["check-out","s",null,null,null,null,null]')
  assert.equal(group.fingerprint, '["check-out",null,100,null,null,null,null]')
  assert.equal(located.fingerprint, '["check-in",null,null,25,121,0,90]')
  assert.equal(checkInReceiptStatus(enter, undefined), undefined)
  assert.equal(checkInReceiptStatus(enter, enter), 'ok')
  assert.equal(checkInReceiptStatus(enter, located), 'conflict')
  assert.equal(checkInReceiptStatus(group, exit), 'conflict')
  assert.equal(checkInReceiptStatus({ ...enter, ownerGeneration: 1 }, enter), 'conflict')
  const legacy = { action: 'check-out', requestedSession: 's' }
  assert.equal(checkInReceiptStatus(exit, legacy), 'ok')
  assert.equal(checkInReceiptStatus(group, legacy), 'conflict')
  assert.equal(checkInReceiptStatus({ ...exit, ownerGeneration: 1 }, legacy), 'conflict')
})
