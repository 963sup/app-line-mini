import { eligibleParticipation } from '../../application/queries/human/eligible-participation.ts'
import {
  activeParticipation,
  readOwnActiveParticipation,
} from '../../application/queries/human/active-participation.ts'
import { canViewOrganizationParticipation } from '../../domain/human/check-in-access.ts'
import { decideRequest } from '../../domain/human/request-review.ts'
import { requestLeave } from '../../domain/human/leave.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  activeCheckInSession,
  activeCheckInSource,
  activeReference,
  canParticipate,
  changeParticipationInterval,
  checkInOutDecision,
  correctParticipation,
} from '../../domain/human/participation.ts'
import type { ActiveCheckIn, CheckInSession } from '../../domain/human/participation.ts'
import { checkInReceiptIntent, checkInReceiptStatus } from '../../domain/human/check-in-receipt.ts'
import { checkGeofence } from '../../domain/human/check-geofence.ts'

void test('個人本人與組織成員可參與，訪客不可', () => {
  assert.equal(canParticipate('a', 'a', false), true)
  assert.equal(canParticipate('a', 'organization:b', true), true)
  assert.equal(canParticipate('a', 'organization:b', false), false)
})

void test('定位誤差範圍完全落在圍籬才接受，邊界相切與超出分開判定', () => {
  assert.equal(checkGeofence(100, undefined, 0), 'location-required')
  assert.equal(checkGeofence(100, 95, 5), undefined)
  assert.equal(checkGeofence(100, 105, 5), 'location-inaccurate')
  assert.equal(checkGeofence(100, 106, 5), 'outside-geofence')
})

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

void test('本人快捷查詢只披露有效可操作場次，拒絕來源時不讀場次', async () => {
  let reference: Record<string, unknown> | undefined = pointer
  let permission: { archived: boolean; ownerGeneration: number; canManage: boolean } | undefined = {
    archived: false,
    ownerGeneration: 2,
    canManage: false,
  }
  let observed: CheckInSession | undefined = session
  let reads = 0
  const source = {
    pointer: () => Promise.resolve(reference),
    authorize: () => Promise.resolve(permission),
    session: () => {
      reads++
      return Promise.resolve(observed)
    },
  }
  const query = () => readOwnActiveParticipation(source, 'user')
  assert.deepEqual(await query(), { status: 'ok', ...pointer, checkedInAt: 100 })
  assert.equal(reads, 1)
  for (const unavailable of [
    undefined,
    { ...permission, archived: true },
    { ...permission, ownerGeneration: 3 },
  ]) {
    permission = unavailable
    assert.deepEqual(await query(), { status: 'unavailable' })
    assert.equal(reads, 1)
  }
  permission = { archived: false, ownerGeneration: 2, canManage: false }
  for (const bad of [
    undefined,
    { ...session, subject: 'other' },
    { ...session, checkedOutAt: 110 },
  ]) {
    observed = bad
    assert.deepEqual(await query(), { status: 'conflict' })
  }
  observed = { ...session, checkedInAt: 8.64e15 }
  assert.deepEqual(await query(), { status: 'ok', ...pointer, checkedInAt: 8.64e15 })
  for (const checkedInAt of [-1, 1.5, NaN, Infinity, 8.64e15 + 1]) {
    observed = { ...session, checkedInAt }
    assert.deepEqual(await query(), { status: 'conflict' })
    const scoped = await activeParticipation(source, 'user', pointer, permission)
    assert.equal(scoped, undefined)
    assert.deepEqual(checkInOutDecision(scoped, { action: 'check-out' }, 120), {
      status: 'conflict',
    })
  }
  reference = { ...pointer, ownerGeneration: -1 }
  assert.deepEqual(await query(), { status: 'conflict' })
  reference = undefined
  assert.deepEqual(await query(), { status: 'none' })
})

void test('全域簽到與簽退只接受合法的配對狀態轉移', () => {
  const enter = { action: 'check-in' } as const
  const leave = { action: 'check-out', sessionId: session.id } as const
  const conflict = { status: 'conflict' }
  const here = { here: true, session }
  const elsewhere = { here: false, session }
  assert.deepEqual(checkInOutDecision(null, enter, 120), { status: 'ok', action: 'check-in' })
  for (const now of [-1, 1.5, NaN, Infinity, 8.64e15 + 1]) {
    assert.deepEqual(checkInOutDecision(null, enter, now), conflict)
    assert.deepEqual(checkInOutDecision(here, leave, now), conflict)
  }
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

void test('缺少指標可重新簽到，損壞的配對識別與世代必須拒絕', () => {
  assert.equal(activeReference(undefined), null)
  assert.deepEqual(activeReference(pointer), pointer)
  for (const change of [
    { ownerId: '' },
    { repositoryId: 'a/b' },
    { sessionId: '' },
    { ownerGeneration: -1 },
    { ownerGeneration: 0.5 },
  ]) {
    const invalid = activeReference({ ...pointer, ...change })
    assert.equal(invalid, undefined)
    assert.deepEqual(checkInOutDecision(invalid, { action: 'check-in' }, 120), {
      status: 'conflict',
    })
  }
})

void test('區間驗證原始識別與時間，補正保留觀測值', () => {
  const interval = { id: 'move', kind: 'movement', subject: 'member', from: 100 } as const
  const input = { id: 'end', kind: 'movement', subject: 'member', endId: 'move' } as const
  assert.equal(changeParticipationInterval(interval, input, 99).status, 'conflict')
  assert.equal(
    changeParticipationInterval(interval, { ...input, endId: 'other' }, 110).status,
    'conflict',
  )
  assert.deepEqual(changeParticipationInterval(interval, input, 110), {
    status: 'ok',
    interval: { ...interval, until: 110, status: 'closed' },
  })
  for (const from of [-1, 0.1, Number.NaN]) {
    assert.equal(changeParticipationInterval({ ...interval, from }, input, 110).status, 'conflict')
  }
  for (const kind of ['movement', 'break'] as const) {
    const start = { id: 'start', kind, subject: 'member' }
    const result = changeParticipationInterval(undefined, start, 0)
    assert.deepEqual(result, { status: 'ok', interval: { ...start, from: 0, status: 'open' } })
  }
  const original = Object.freeze({ id: 'session', subject: 'member', checkedInAt: 100 })
  const proposal = {
    id: 'fix',
    sessionId: original.id,
    checkedInAt: 90,
    checkedOutAt: 120,
    reason: '補正',
  }
  assert.equal(correctParticipation('member', proposal, undefined, 130).status, 'conflict')
  assert.equal(correctParticipation('member', proposal, original, 119).status, 'invalid')
  const correction = correctParticipation('member', proposal, original, 130)
  assert.equal(correction.status, 'ok')
  assert.equal(correction.correction.status, 'pending')
  assert.equal(original.checkedInAt, 100)
})

void test('請假與補卡只能由另一位有權者裁決，本人僅能撤回待審', () => {
  const request = { id: 'leave', subject: 'member', from: 100, until: 120, requestedAt: 80 }
  assert.equal(requestLeave({ ...request, from: 120 }).status, 'invalid')
  const result = requestLeave(request)
  assert.equal(result.status, 'ok')
  const self = { subject: request.subject, canReview: true }
  const manager = { subject: 'manager', canReview: true }
  for (const [kind, approve, reject, cancel] of [
    ['leave', 'approveLeave', 'rejectLeave', 'cancelLeave'],
    ['correction', 'approveCorrection', 'rejectCorrection', 'cancelCorrection'],
  ] as const) {
    const target: Parameters<typeof decideRequest>[0] = { ...result.leave, kind }
    assert.equal(decideRequest(target, cancel, manager, 90).status, 'forbidden')
    assert.equal(decideRequest(target, cancel, self, 90).status, 'ok')
    assert.equal(
      decideRequest(target, kind === 'leave' ? 'approveCorrection' : 'approveLeave', manager, 90)
        .status,
      'conflict',
    )
    for (const action of [approve, reject] as const) {
      assert.equal(decideRequest(target, action, self, 90).status, 'forbidden')
      assert.equal(
        decideRequest(target, action, { ...manager, canReview: false }, 90).status,
        'forbidden',
      )
      assert.equal(
        decideRequest({ ...target, requestedAt: -1 }, action, manager, 90).status,
        'conflict',
      )
      const decision = decideRequest(target, action, manager, 90)
      assert.equal(decision.status, 'ok')
      assert.deepEqual(decision.patch, {
        status: action === approve ? 'approved' : 'rejected',
        decidedBy: manager.subject,
        decidedAt: 90,
      })
      assert.equal(
        decideRequest({ ...target, ...decision.patch }, cancel, self, 91).status,
        'conflict',
      )
    }
  }
})

void test('組織參與可見性同時要求讀權、當前歸屬、成員身分及本人或管理資格', () => {
  const access = { canRead: true, ownerId: 'org', organizationMember: true, owner: false }
  const canView = (actor: string, changes: Partial<typeof access> = {}) =>
    canViewOrganizationParticipation('me', 'org', actor, { ...access, ...changes })
  assert.ok(canView('me'))
  assert.ok(!canView('other'))
  assert.ok(canView('other', { owner: true }))
  assert.ok(!canView('me', { organizationMember: false, owner: true }))
  assert.ok(!canView('me', { ownerId: 'other' }))
  assert.ok(!canView('other', { canRead: false, owner: true }))
})

void test('快捷候選只回傳授權且未封存的作業與目前世代', async () => {
  const candidates = ['allowed', 'denied', 'archived'].map((repositoryId) => ({
    ownerId: 'owner',
    repositoryId,
    name: repositoryId,
  }))
  const called: Array<string> = []
  const result = await eligibleParticipation(candidates, ({ repositoryId }) => {
    called.push(repositoryId)
    return Promise.resolve(
      repositoryId === 'denied'
        ? undefined
        : { canManage: false, archived: repositoryId === 'archived', ownerGeneration: 7 },
    )
  })
  assert.deepEqual(called, ['allowed', 'denied', 'archived'])
  assert.deepEqual(result, [
    {
      ownerId: 'owner',
      repositoryId: 'allowed',
      name: 'allowed',
      ownerGeneration: 7,
      canManage: false,
    },
  ])
  assert.deepEqual(
    await eligibleParticipation([], () => Promise.reject(new Error('unexpected read'))),
    [],
  )
})
