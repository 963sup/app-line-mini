import {
  authorizeRepositoryCheckIn,
  recordRepositoryCheckIn,
} from '../../src/bootstrap/operations/repository/activity.server.ts'
import { repositoryEventSubscribers } from '../../src/bootstrap/events/repository-event-bus.server.ts'
import { firestoreEventBus } from '../../src/infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import { firestoreTest } from '../support/firestore.ts'
import { firestoreUnitOfWork } from '../../src/infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import {
  budgetDependencies,
  disbursementDependencies,
  pointsDependencies,
} from '../../src/bootstrap/dependencies/resource/financial.server.ts'
import { budgetForActor } from '../../src/bootstrap/operations/finance/budget.server.ts'
import { disbursementForActor } from '../../src/bootstrap/operations/finance/disbursement.server.ts'
import { pointsForActor } from '../../src/bootstrap/operations/points/points.server.ts'
import { contract as budgetContract } from '../../src/contexts/resource/contracts/operations/budget/budget.contract.ts'
import { contract as financeContract } from '../../src/contexts/resource/contracts/operations/disbursement/disbursement.contract.ts'
import { contract as pointsContract } from '../../src/contexts/resource/contracts/operations/points/points.contract.ts'

void test('財務預算、請款、獎勵與沖銷共同提交；拒絕、重送、並行、撤權、回滾與直接入口防繞過', async (t) => {
  const db = firestoreTest(t)
  const uow = firestoreUnitOfWork(db)
  const budgets = budgetDependencies(uow),
    finance = disbursementDependencies(uow),
    points = pointsDependencies(uow)
  const enterpriseId = 'enterprise:' + randomUUID(),
    organizationId = 'organization:' + randomUUID(),
    repositoryId = randomUUID()
  const target = { enterpriseId, organizationId, repositoryId }
  const owner = 'owner',
    delegate = 'delegate',
    member = 'member',
    other = 'other'
  await Promise.all(
    [owner, delegate, member, other].map((uid) => db.doc('users/' + uid).set({ displayName: uid })),
  )
  await db
    .doc('accounts/' + enterpriseId)
    .set({ version: 1, name: 'Enterprise', members: [owner], directOwners: [owner] })
  await db.doc('accounts/' + organizationId).set({
    version: 1,
    name: 'Org',
    enterpriseId,
    enterpriseAffiliationVersion: 1,
    members: [owner, delegate, member],
    directOwners: [owner, delegate],
  })
  await db
    .doc('repositories/' + repositoryId)
    .set({ ownerId: organizationId, ownerGeneration: 1, name: 'Repo', visibility: 'private' })
  const evidence = { fileId: 'receipt', revisionId: 'revision' }
  await db.doc('fileRevisions/revision').set({ repositoryId, fileId: evidence.fileId, version: 1 })
  const budget = async (subject: string, input: object) => {
    const data = v.parse(budgetContract.input, {
      expectedSubject: subject,
      enterpriseId,
      affiliationVersion: 1,
      ownerGeneration: 'repositoryId' in input ? 1 : 0,
      ...input,
    })
    return v.parse(budgetContract.outputFor(data), await budgetForActor({ subject }, data, budgets))
  }
  const move = async (subject: string, input: object, deps = finance) => {
    const data = v.parse(financeContract.input, { expectedSubject: subject, ...target, ...input })
    return v.parse(
      financeContract.outputFor(data),
      await disbursementForActor({ subject }, data, deps),
    )
  }
  const ledger = async (subject: string, input: object) => {
    const data = v.parse(pointsContract.input, {
      expectedSubject: subject,
      enterpriseId,
      userId: member,
      ...input,
    })
    return v.parse(pointsContract.outputFor(data), await pointsForActor({ subject }, data, points))
  }
  const assertState = async (
    available: number,
    consumed: number,
    balance: number,
    transactions: number,
  ) => {
    const b = await budget(delegate, { ...target, action: 'read' })
    assert.ok(b.status === 'ok' && 'budget' in b)
    assert.equal(b.available, available)
    assert.equal(b.budget.consumed, consumed)
    const p = await ledger(member, { action: 'read' })
    assert.ok('account' in p && p.account)
    assert.equal(p.account.balance, balance)
    assert.equal(p.transactions.length, transactions)
  }
  assert.equal((await ledger(owner, { action: 'create', name: 'Points' })).status, 'ok')
  assert.equal(
    (
      await ledger(owner, {
        action: 'authorize',
        organizationId,
        enabled: true,
        expectedVersion: 0,
      })
    ).status,
    'ok',
  )
  const originalGrant = {
    action: 'grant',
    amount: 20,
    reason: 'before budget',
    requestId: randomUUID(),
  }
  assert.equal((await ledger(owner, originalGrant)).status, 'ok')
  assert.equal(
    (await budget(owner, { action: 'create', amount: 1000, requestId: randomUUID() })).status,
    'ok',
  )
  assert.equal(
    (
      await budget(owner, {
        action: 'allocate',
        organizationId,
        amount: 800,
        version: 0,
        parentVersion: 1,
        requestId: randomUUID(),
      })
    ).status,
    'ok',
  )
  assert.equal(
    (
      await budget(delegate, {
        action: 'allocate',
        organizationId,
        repositoryId,
        amount: 500,
        version: 0,
        parentVersion: 1,
        requestId: randomUUID(),
      })
    ).status,
    'ok',
  )
  assert.equal(
    (await ledger(owner, { action: 'grant', amount: 1, reason: 'bypass', requestId: randomUUID() }))
      .status,
    'forbidden',
  )
  assert.equal(
    (
      await ledger(delegate, {
        action: 'grant',
        organizationId,
        amount: 1,
        reason: 'bypass',
        requestId: randomUUID(),
      })
    ).status,
    'forbidden',
  )
  assert.equal((await ledger(owner, originalGrant)).status, 'ok')
  await assertState(500, 0, 20, 1)
  const claim = {
    action: 'submit',
    affiliationVersion: 1,
    ownerGeneration: 1,
    id: randomUUID(),
    amount: 100,
    reason: 'claim',
    evidence,
  }
  assert.equal((await move(other, claim)).status, 'forbidden')
  assert.equal(
    v.safeParse(financeContract.input, {
      ...target,
      ...claim,
      expectedSubject: member,
      id: 'a'.repeat(64),
    }).success,
    false,
  )
  for (const stale of [{ affiliationVersion: 0 }, { ownerGeneration: 0 }]) {
    assert.equal((await move(member, { ...claim, ...stale })).status, 'conflict')
    assert.equal((await move(member, { action: 'read', id: claim.id })).status, 'not-found')
  }
  const view = await move(member, { action: 'list' })
  assert.ok(
    'ownerGeneration' in view && view.ownerGeneration === 1 && view.affiliationVersion === 1,
  )
  for (const missing of [{ affiliationVersion: undefined }, { ownerGeneration: undefined }]) {
    assert.equal(
      v.safeParse(financeContract.input, {
        expectedSubject: member,
        ...target,
        ...claim,
        ...missing,
      }).success,
      false,
    )
  }
  const submitted = await move(member, claim)
  assert.ok('record' in submitted && submitted.record.state === 'pending')
  assert.deepEqual(await move(member, claim), submitted)
  assert.equal(
    (await move(delegate, { action: 'approve', id: claim.id, amount: 99, version: 1 })).status,
    'invalid',
  )
  assert.equal(
    (await move(member, { action: 'approve', id: claim.id, version: 1 })).status,
    'forbidden',
  )
  await assertState(500, 0, 20, 1)
  assert.equal(
    (
      await ledger(owner, {
        action: 'authorize',
        organizationId,
        enabled: false,
        expectedVersion: 1,
      })
    ).status,
    'ok',
  )
  assert.equal(
    (await move(delegate, { action: 'approve', id: claim.id, version: 1 })).status,
    'forbidden',
  )
  await assertState(500, 0, 20, 1)
  assert.equal(
    (
      await ledger(owner, {
        action: 'authorize',
        organizationId,
        enabled: true,
        expectedVersion: 2,
      })
    ).status,
    'ok',
  )
  const approve = { action: 'approve', id: claim.id, version: 1 }
  const approvals = await Promise.all([move(delegate, approve), move(delegate, approve)])
  assert.deepEqual(approvals[0], approvals[1])
  assert.ok('record' in approvals[0] && approvals[0].record.state === 'executed')
  assert.deepEqual(await move(delegate, { action: 'reconcile', id: claim.id }), {
    status: 'ok',
    reconciliation: 'matched',
  })
  await assertState(400, 100, 120, 2)
  assert.equal(
    (
      await ledger(owner, {
        action: 'reverse',
        organizationId,
        transactionId: approvals[0].record.transactionId,
        reason: 'bypass',
      })
    ).status,
    'conflict',
  )
  const rejected = { ...claim, id: randomUUID(), amount: 400 }
  assert.equal((await move(member, rejected)).status, 'ok')
  assert.equal(
    (await move(delegate, { action: 'reject', id: rejected.id, version: 1 })).status,
    'ok',
  )
  const withdrawn = { ...claim, id: randomUUID() }
  assert.equal((await move(member, withdrawn)).status, 'ok')
  assert.equal(
    (await move(member, { action: 'withdraw', id: withdrawn.id, version: 1 })).status,
    'ok',
  )
  await assertState(400, 100, 120, 2)
  const failing = {
    ...finance,
    disbursements(scope: Parameters<typeof finance.disbursements>[0]) {
      const store = finance.disbursements(scope)
      return {
        ...store,
        create() {
          throw Error('injected finance save failure')
        },
      }
    },
  }
  const reward = {
    action: 'grant',
    affiliationVersion: 1,
    ownerGeneration: 1,
    id: randomUUID(),
    amount: 300,
    reason: 'reward',
    beneficiaryId: member,
  }
  for (const stale of [{ affiliationVersion: 0 }, { ownerGeneration: 0 }]) {
    assert.equal((await move(delegate, { ...reward, ...stale })).status, 'conflict')
    await assertState(400, 100, 120, 2)
  }
  await assert.rejects(move(delegate, reward, failing), /injected finance save failure/)
  await assertState(400, 100, 120, 2)
  assert.equal((await move(delegate, { action: 'read', id: reward.id })).status, 'not-found')
  const competing = await Promise.all([
    move(delegate, reward),
    move(delegate, { ...reward, id: randomUUID() }),
  ])
  assert.equal(competing.filter((r) => r.status === 'ok').length, 1)
  const granted = competing.find((r) => r.status === 'ok')
  assert.ok(granted && 'record' in granted)
  await assertState(100, 400, 420, 3)
  const page = await move(member, { action: 'list' })
  assert.ok('records' in page && page.records.length === 4)
  assert.equal((await move(other, { action: 'read', id: claim.id })).status, 'forbidden')
  const reversal = {
    action: 'reverse',
    id: granted.record.id,
    version: granted.record.version,
    reason: 'correction',
  }
  assert.equal((await move(delegate, reversal)).status, 'forbidden')
  // A damaged financial snapshot must not make the ledger and original budget diverge.
  const intentRef = (
    await db.collection('financeDisbursements').where('id', '==', reversal.id).get()
  ).docs[0].ref
  const intent = (await intentRef.get()).data()!
  await intentRef.update({ amount: 200 })
  assert.deepEqual(await move(member, { action: 'reconcile', id: reversal.id }), {
    status: 'ok',
    reconciliation: 'mismatch',
  })
  assert.equal((await move(owner, reversal)).status, 'conflict')
  assert.deepEqual((await intentRef.get()).data(), { ...intent, amount: 200 })
  await assertState(100, 400, 420, 3)
  await intentRef.update({ amount: 300, id: randomUUID() })
  assert.equal((await move(owner, reversal)).status, 'conflict')
  await assertState(100, 400, 420, 3)
  await intentRef.set(intent)
  const reversed = await move(owner, reversal)
  assert.ok('record' in reversed && reversed.record.state === 'reversed')
  assert.deepEqual(await move(owner, reversal), reversed)
  assert.deepEqual(await move(member, { action: 'reconcile', id: granted.record.id }), {
    status: 'ok',
    reconciliation: 'matched',
  })
  await assertState(400, 100, 120, 4)
  assert.equal((await db.collection('pointsTransactions').get()).size, 4)
  // Direct legacy reversal is still independent of Finance and does not return capacity.
  const legacy = await ledger(member, { action: 'read' })
  assert.ok('transactions' in legacy)
  const old = legacy.transactions.find((tx) => tx.reason === originalGrant.reason)!
  assert.equal(
    (await ledger(owner, { action: 'reverse', transactionId: old.id, reason: 'legacy correction' }))
      .status,
    'ok',
  )
  await assertState(400, 100, 100, 5)
  const recipients = await move(delegate, { action: 'recipients' })
  assert.ok('recipients' in recipients && recipients.recipients.some((row) => row.id === member))
  assert.equal((await move(member, { action: 'recipients' })).status, 'forbidden')
  // Commit checkout without dispatch, as if the producer stopped before delivery.
  const bus = firestoreEventBus(db, repositoryEventSubscribers)
  async function complete(subject: string) {
    const run = (sessionId?: string) =>
      uow.run(async (scope) => {
        const access = await authorizeRepositoryCheckIn(
          scope,
          repositoryId,
          subject,
          organizationId,
        )
        assert.ok(access)
        const base = { ownerId: organizationId, repositoryId, requestId: randomUUID() }
        const result = await recordRepositoryCheckIn(
          scope,
          access,
          bus,
          subject,
          sessionId ? { ...base, action: 'check-out', sessionId } : { ...base, action: 'check-in' },
        )
        assert.ok('event' in result && result.event)
        return result.event
      })
    const start = await run()
    const end = await run(start.sessionId)
    assert.equal(end.sessionId, start.sessionId)
    assert.equal(end.checkout?.checkedInAt, start.occurredAt)
    assert.equal(end.checkout.checkedOutAt, end.occurredAt)
    return end
  }
  const configure = async (rate: { points: number; intervalMinutes: number } | null) => {
    const read = await budget(delegate, { ...target, action: 'read' })
    assert.ok('budget' in read)
    const result = await budget(delegate, {
      ...target,
      action: 'setCheckoutRate',
      rate,
      version: read.budget.version,
      requestId: randomUUID(),
    })
    assert.ok('receipt' in result)
    return result.receipt.budgetVersion
  }
  const manual = await complete(member)
  assert.equal(await bus.retryPending(), 0)
  const rate = { points: 15, intervalMinutes: 60 }
  const version = await configure(rate)
  const checkout = await complete(member)
  const id = checkout.sessionId
  const task = db.doc('repositoryEventDeliveries/' + checkout.id + '.finance-checkout')
  const delivery = (await task.get()).data()
  assert.ok(delivery)
  assert.equal((await move(delegate, { action: 'read', id })).status, 'not-found')
  const second = await complete(member)
  const own = await complete(delegate)
  assert.equal(await bus.retryPending(), 0)
  assert.equal((await task.get()).exists, false)
  const queue = { action: 'list', pendingOnly: true, repositoryId: undefined }
  assert.equal((await move(member, queue)).status, 'forbidden')
  const pendingPage = await move(delegate, queue)
  assert.ok(
    'records' in pendingPage &&
      pendingPage.records.some((row) => row.id === id) &&
      !pendingPage.records.some((row) => row.id === own.sessionId),
  )
  const mine = await move(member, { action: 'history', checkoutIds: [id, own.sessionId] })
  assert.ok('records' in mine && mine.records.length === 1 && mine.records[0]?.id === id)
  assert.equal('suggestedPoints' in mine.records[0], false)
  const progress = await move(member, {
    action: 'history',
    checkoutIds: [id, own.sessionId],
    includeSuggestion: true,
  })
  assert.ok('records' in progress && progress.records.length === 1)
  assert.ok('suggestedPoints' in progress.records[0] && progress.records[0].suggestedPoints === 0)
  assert.equal('estimate' in progress.records[0], false)
  assert.equal(progress.records[0].amount, null)
  assert.equal(
    (await move(member, { action: 'history', recentDecisions: true, includeSuggestion: true }))
      .status,
    'invalid',
  )
  const review = await move(delegate, { action: 'read', id })
  assert.ok(
    'record' in review && review.record.kind === 'checkout' && review.record.state === 'pending',
  )
  assert.equal(review.record.amount, null)
  assert.deepEqual(review.record.estimate, { ...rate, version, suggestedPoints: 0 })
  const manualReview = await move(delegate, { action: 'read', id: manual.sessionId })
  assert.ok('record' in manualReview && !manualReview.record.estimate)
  const changed = { points: 20, intervalMinutes: 30 }
  const changedVersion = await configure(changed)
  const newer = await complete(member)
  assert.equal(await bus.retryPending(), 0)
  const latest = await move(delegate, { action: 'read', id: newer.sessionId })
  assert.ok('record' in latest)
  assert.deepEqual(latest.record.estimate, {
    ...changed,
    version: changedVersion,
    suggestedPoints: 0,
  })
  await configure(null)
  const disabled = await complete(member)
  assert.equal(await bus.retryPending(), 0)
  const unrated = await move(delegate, { action: 'read', id: disabled.sessionId })
  assert.ok('record' in unrated && !unrated.record.estimate)
  assert.deepEqual(await move(delegate, { action: 'read', id }), review)
  assert.equal(review.record.interval?.checkedInAt, checkout.checkout?.checkedInAt)
  const checkoutApproval = { action: 'approve', version: 1, id, amount: 35 }
  assert.equal(
    (await move(delegate, { ...checkoutApproval, id: own.sessionId })).status,
    'forbidden',
  )
  assert.equal((await move(delegate, { ...checkoutApproval, amount: undefined })).status, 'invalid')
  assert.equal((await move(delegate, { ...checkoutApproval, amount: 401 })).status, 'conflict')
  // Archival blocks new spending, but an independent reviewer can still close a pending case.
  const openClaim = { ...claim, id: randomUUID() }
  assert.equal((await move(member, openClaim)).status, 'ok')
  const repositoryRef = db.doc('repositories/' + repositoryId)
  await repositoryRef.update({ archived: true })
  assert.equal((await move(delegate, checkoutApproval)).status, 'forbidden')
  assert.deepEqual(await move(member, { action: 'read', id }), review)
  await assertState(400, 100, 100, 5)
  assert.equal(
    (await move(delegate, { action: 'reject', version: 1, id: second.sessionId })).status,
    'ok',
  )
  const withdraw = { action: 'withdraw', id: openClaim.id, version: 1 }
  assert.equal((await move(delegate, withdraw)).status, 'forbidden')
  const stillPending = await move(member, { action: 'read', id: openClaim.id })
  assert.ok('record' in stillPending && stillPending.record.state === 'pending')
  assert.equal((await move(member, withdraw)).status, 'ok')
  const cancelled = await move(member, { action: 'read', id: openClaim.id })
  assert.ok('record' in cancelled && cancelled.record.state === 'withdrawn')
  const closed = await move(member, { action: 'read', id: second.sessionId })
  assert.ok('record' in closed && closed.record.state === 'rejected')
  await assertState(400, 100, 100, 5)
  await repositoryRef.update({ archived: false })
  assert.equal(
    (await move(delegate, { ...checkoutApproval, id: second.sessionId })).status,
    'conflict',
  )
  assert.deepEqual(await move(member, { action: 'read', id }), review)
  await assertState(400, 100, 100, 5)
  const failedApproval = {
    ...finance,
    disbursements(scope: Parameters<typeof finance.disbursements>[0]) {
      return {
        ...finance.disbursements(scope),
        save() {
          throw Error('injected checkout save failure')
        },
      }
    },
  }
  await assert.rejects(
    move(delegate, checkoutApproval, failedApproval),
    /injected checkout save failure/,
  )
  assert.deepEqual(await move(delegate, { action: 'read', id }), review)
  await assertState(400, 100, 100, 5)
  const [first, duplicate] = await Promise.all([
    move(delegate, checkoutApproval),
    move(delegate, checkoutApproval),
  ])
  assert.ok('record' in first && first.record.state === 'executed')
  assert.deepEqual(first, duplicate)
  assert.deepEqual(first.record.estimate, review.record.estimate)
  assert.equal(first.record.amount, 35)
  const issued = await move(delegate, { action: 'list', summary: true })
  assert.ok(
    'checkoutSummary' in issued &&
      issued.checkoutSummary?.executed === 1 &&
      issued.checkoutSummary.points === 35,
  )
  const restricted = await move(member, { action: 'list', summary: true })
  assert.ok('records' in restricted && !('checkoutSummary' in restricted))
  const noPending = await move(delegate, queue)
  assert.ok(
    'records' in noPending &&
      !noPending.records.some((row) => row.id === id || row.id === second.sessionId),
  )
  assert.equal((await move(delegate, { ...checkoutApproval, amount: 36 })).status, 'conflict')
  await task.create(delivery)
  assert.equal(await bus.retryPending(), 0)
  assert.deepEqual(await move(delegate, { action: 'read', id }), first)
  await assertState(365, 135, 135, 6)
  const undo = { action: 'reverse', id, version: 2, reason: 'review correction' }
  // A correction still requires both owner roles and restores the original consumption once.
  await repositoryRef.update({ archived: true })
  assert.equal((await move(delegate, undo)).status, 'forbidden')
  assert.deepEqual(await move(member, { action: 'read', id }), first)
  await assertState(365, 135, 135, 6)
  const correction = await move(owner, undo)
  assert.ok('record' in correction && correction.record.state === 'reversed')
  await assertState(400, 100, 100, 7)
  assert.deepEqual(await move(owner, undo), correction)
  assert.deepEqual(await move(member, { action: 'read', id }), correction)
  await assertState(400, 100, 100, 7)
  await repositoryRef.update({ archived: false })
  assert.deepEqual(await move(owner, undo), correction)
  assert.deepEqual(await move(member, { action: 'reconcile', id }), {
    status: 'ok',
    reconciliation: 'matched',
  })
  await assertState(400, 100, 100, 7)
  const decisions = await move(member, { action: 'history', recentDecisions: true })
  assert.ok(
    'records' in decisions &&
      decisions.records.some((row) => row.id === id && row.state === 'reversed') &&
      decisions.records.some((row) => row.id === second.sessionId && row.state === 'rejected'),
  )
  const stats = await move(delegate, { action: 'list', summary: true })
  assert.ok('checkoutSummary' in stats)
  assert.deepEqual(stats.checkoutSummary, {
    executed: 0,
    pending: 4,
    reversed: 1,
    rejected: 1,
    points: 0,
  })
  const delayed = { ...reward, id: randomUUID(), amount: 10 }
  await assert.rejects(move(delegate, delayed, failing), /injected finance save failure/)
  await assertState(400, 100, 100, 7)
  const stale = await complete(member)
  const pending = { ...claim, id: randomUUID() }
  assert.equal((await move(member, pending)).status, 'ok')
  await db.doc('repositories/' + repositoryId).update({ ownerGeneration: 2 })
  assert.equal(await bus.retryPending(), 0)
  const refreshed = await move(delegate, queue)
  assert.ok(
    'records' in refreshed && !refreshed.records.some((row) => row.repositoryId === repositoryId),
  )
  const past = await move(member, { action: 'history' })
  assert.ok('records' in past && !past.records.some((row) => row.id === stale.sessionId))
  assert.equal((await move(owner, { ...checkoutApproval, id: own.sessionId })).status, 'forbidden')
  assert.equal(
    (await move(delegate, { action: 'approve', id: pending.id, version: 1 })).status,
    'forbidden',
  )
  const history = await move(member, { action: 'history' })
  assert.ok('records' in history && history.records.some((row) => row.id === pending.id))
  assert.ok(
    history.records.every(
      (row) => row.beneficiaryId === member && !('evidence' in row) && !('decidedBy' in row),
    ),
  )
  assert.deepEqual(await move(member, { action: 'reconcile', id: claim.id }), {
    status: 'ok',
    reconciliation: 'matched',
  })
  assert.equal(
    (await move(other, { action: 'withdraw', id: pending.id, version: 1 })).status,
    'forbidden',
  )
  assert.equal(
    (await move(member, { action: 'withdraw', id: pending.id, version: 1 })).status,
    'ok',
  )
  const parent = await budget(delegate, { action: 'read', organizationId })
  assert.ok('budget' in parent)
  assert.equal(
    (
      await budget(delegate, {
        action: 'allocate',
        organizationId,
        repositoryId,
        ownerGeneration: 2,
        version: 0,
        parentVersion: parent.budget.version,
        amount: 100,
        requestId: randomUUID(),
      })
    ).status,
    'ok',
  )
  const scope = await move(delegate, { action: 'recipients' })
  assert.ok(
    'ownerGeneration' in scope && scope.ownerGeneration === 2 && scope.affiliationVersion === 1,
  )
  assert.equal((await move(delegate, delayed)).status, 'conflict')
  await assertState(100, 0, 100, 7)
  assert.equal((await move(delegate, { action: 'read', id: delayed.id })).status, 'not-found')
  const fresh = {
    ...delayed,
    id: randomUUID(),
    ownerGeneration: scope.ownerGeneration,
    affiliationVersion: scope.affiliationVersion,
  }
  const accepted = await move(delegate, fresh)
  assert.equal(accepted.status, 'ok')
  assert.deepEqual(await move(delegate, fresh), accepted)
  await assertState(90, 10, 110, 8)
  const after = await move(member, { action: 'history' })
  assert.ok(
    'records' in after &&
      after.records.some((row) => row.id === pending.id && row.state === 'withdrawn'),
  )
})
