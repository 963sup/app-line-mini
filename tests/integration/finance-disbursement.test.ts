import assert from 'node:assert/strict'
import test from 'node:test'
import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import { firestoreTest } from '../support/firestore.ts'
import { firestoreUnitOfWork } from '../../src/infrastructure/integrations/firebase/admin/firestore/unit-of-work.server.ts'
import { budgetDependencies } from '../../src/bootstrap/dependencies/finance/budget.server.ts'
import { disbursementDependencies } from '../../src/bootstrap/dependencies/finance/disbursement.server.ts'
import { pointsDependencies } from '../../src/bootstrap/dependencies/points/points.server.ts'
import { budgetForActor } from '../../src/bootstrap/operations/finance/budget.server.ts'
import { disbursementForActor } from '../../src/bootstrap/operations/finance/disbursement.server.ts'
import { pointsForActor } from '../../src/bootstrap/operations/points/points.server.ts'
import { contract as budgetContract } from '../../src/contexts/finance/contracts/operations/budget/budget.contract.ts'
import { contract as financeContract } from '../../src/contexts/finance/contracts/operations/disbursement/disbursement.contract.ts'
import { contract as pointsContract } from '../../src/contexts/points/contracts/operations/points/points.contract.ts'

test('財務預算、請款、獎勵與沖銷共同提交；拒絕、重送、並行、撤權、回滾與直接入口防繞過', async (t) => {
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
    assert.ok('budget' in b && b.status === 'ok')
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
  const claim = { action: 'submit', id: randomUUID(), amount: 100, reason: 'claim', evidence }
  assert.equal((await move(other, claim)).status, 'forbidden')
  const submitted = await move(member, claim)
  assert.ok('record' in submitted && submitted.record.state === 'pending')
  assert.deepEqual(await move(member, claim), submitted)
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
    id: randomUUID(),
    amount: 300,
    reason: 'reward',
    beneficiaryId: member,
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
  const pending = { ...claim, id: randomUUID() }
  assert.equal((await move(member, pending)).status, 'ok')
  await db.doc('repositories/' + repositoryId).update({ ownerGeneration: 2 })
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
  const after = await move(member, { action: 'history' })
  assert.ok(
    'records' in after &&
      after.records.some((row) => row.id === pending.id && row.state === 'withdrawn'),
  )
})
