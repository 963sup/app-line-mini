import assert from 'node:assert/strict'
import test from 'node:test'
import { changeVerification, verificationApplies } from '../../../domain/enterprise/verification.ts'

const target = { id: 'enterprise:sample', generation: 'g1', evidenceRevision: 'r1' }
const owner = { uid: 'owner', effectiveOwner: true, delegatedReviewer: false }
const reviewer = { uid: 'reviewer', effectiveOwner: false, delegatedReviewer: true }
const submit = { type: 'submit' } as const
const approve = { type: 'approve' } as const
const pending = changeVerification(undefined, target, owner, 'case1', submit)
assert.ok(pending)

void test('送件、獨立核准、重讀及改版後重新申請', () => {
  const approved = changeVerification(pending, target, reviewer, 'case1', approve)
  assert.ok(approved)
  assert.deepEqual(approved, {
    target,
    applicant: owner.uid,
    caseId: 'case1',
    actor: reviewer.uid,
    status: 'approved',
  })
  assert.equal(verificationApplies(approved, target), true)
  assert.equal(changeVerification(approved, target, owner, 'case2', submit), null)
  assert.equal(changeVerification(approved, target, reviewer, 'case1', approve), null)
  const revised = { ...target, evidenceRevision: 'r2' }
  assert.equal(verificationApplies(approved, revised), false)
  assert.equal(changeVerification(approved, revised, owner, 'case2', submit)?.status, 'pending')
  assert.equal(pending.status, 'pending')
})

void test('未授權、迴避、撤權與過期意圖均不產生轉移', () => {
  assert.equal(changeVerification(undefined, target, reviewer, 'case1', submit), null)
  assert.equal(changeVerification(pending, target, owner, 'case2', submit), null)
  assert.equal(changeVerification(pending, target, reviewer, 'case1', { type: 'withdraw' }), null)
  for (const actor of [
    { ...reviewer, uid: owner.uid },
    { ...reviewer, effectiveOwner: true },
    { ...reviewer, delegatedReviewer: false },
  ]) {
    assert.equal(changeVerification(pending, target, actor, 'case1', approve), null)
    assert.equal(
      changeVerification(pending, target, actor, 'case1', { type: 'reject', reason: 'x' }),
      null,
    )
  }
  for (const patch of [
    { id: 'enterprise:other' },
    { generation: 'g2' },
    { evidenceRevision: 'r2' },
  ]) {
    assert.equal(
      changeVerification(pending, { ...target, ...patch }, reviewer, 'case1', approve),
      null,
    )
  }
  assert.equal(verificationApplies(pending, target), false)
})

void test('駁回需理由，修正另案，舊案決策不能命中新案，現任 Owner 可撤回', () => {
  assert.equal(
    changeVerification(pending, target, reviewer, 'case1', { type: 'reject', reason: ' ' }),
    null,
  )
  const rejected = changeVerification(pending, target, reviewer, 'case1', {
    type: 'reject',
    reason: ' 資料不符 ',
  })
  assert.ok(rejected?.status === 'rejected')
  assert.equal(rejected.reason, '資料不符')
  assert.equal(verificationApplies(rejected, target), false)
  assert.equal(changeVerification(rejected, target, owner, 'case1', submit), null)
  const next = changeVerification(rejected, target, owner, 'case2', submit)
  assert.ok(next)
  assert.equal(changeVerification(next, target, reviewer, 'case1', approve), null)
  const closed = changeVerification(next, target, { ...owner, uid: 'other' }, 'case2', {
    type: 'withdraw',
  })
  assert.ok(closed?.status === 'withdrawn')
  assert.equal(changeVerification(closed, target, reviewer, 'case2', approve), null)
})
