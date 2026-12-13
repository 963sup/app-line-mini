import assert from 'node:assert/strict'
import test from 'node:test'
import {
  activeCheckInSession,
  activeCheckInSource,
  checkInOutDecision,
  type ActiveCheckIn,
  type CheckInSession,
} from '../../domain/activity/check-out.ts'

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

test('全域簽到來源資格與世代失效不推定物理離開', () => {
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

test('全域簽到與簽退只接受合法的配對狀態轉移', () => {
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
