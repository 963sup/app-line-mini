import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import '../../mocks/firebase/firebase-require-emulators.mock.ts'
import { firestoreUnitOfWork } from '../../src/infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { stableTupleKey } from '../../src/infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { firestoreBudget } from '../../src/contexts/operations/adapters/outbound/persistence/resource/firestore/resource-budget.server.ts'
import { firestoreDisbursements } from '../../src/contexts/operations/adapters/outbound/persistence/resource/firestore/resource-disbursement.server.ts'
import { firestorePoints } from '../../src/contexts/operations/adapters/outbound/persistence/resource/firestore/resource-points.server.ts'
import {
  budgetGovernanceEnabled,
  executeFinancialPoints,
  operateBudget,
  operateDisbursement,
  operatePoints,
  readFinancialPointsReceipt,
  receiveCheckout,
} from '../../src/contexts/operations/contracts/resource-application.api.ts'
import type {
  BudgetDependencies,
  DisbursementDependencies,
  PointsDependencies,
} from '../../src/contexts/operations/contracts/resource-application.api.ts'

// Only the upstream identity and workplace facts are fixtures. Finance uses real transactions.
async function settlement() {
  const enterpriseId = 'enterprise:' + randomUUID()
  const organizationId = 'organization:' + randomUUID()
  const repositoryId = randomUUID()
  const target = { enterpriseId, organizationId, repositoryId }
  const identity = { ...target, affiliationVersion: 1, ownerGeneration: 1 }
  const owner = randomUUID(),
    member = randomUUID()
  const members: Array<string> = [owner, member]
  const unitOfWork = firestoreUnitOfWork()
  const repository = { ownerId: organizationId, archived: false, ownerGeneration: 1 }
  const facts: BudgetDependencies = {
    unitOfWork,
    store: firestoreBudget,
    ownership: (_, id) =>
      Promise.resolve(
        id === enterpriseId
          ? { members, directOwners: [owner] }
          : id === organizationId
            ? { members, directOwners: [owner], enterpriseId, enterpriseAffiliationVersion: 1 }
            : undefined,
      ),
    mayManage: (actor, account) => account.directOwners.includes(actor),
    userExists: (_, uid) => Promise.resolve(members.includes(uid)),
    repository: (_, id, actor) =>
      Promise.resolve(id === repositoryId && members.includes(actor) ? repository : undefined),
    repositoryState: (_, id) => Promise.resolve(id === repositoryId ? repository : undefined),
  }
  const points: PointsDependencies = {
    ...facts,
    store: firestorePoints,
    isMember: (uid, account) => account?.members.includes(uid) === true,
    requiresBudget: (scope, id) => budgetGovernanceEnabled(id, firestoreBudget(scope)),
    listWallets: () => Promise.resolve([]),
    memberships: () => Promise.resolve([]),
    organizations: () => Promise.resolve([]),
  }
  const deps: DisbursementDependencies = {
    ...facts,
    disbursements: firestoreDisbursements,
    isMember: points.isMember,
    memberLabels: () => Promise.resolve(new Map()),
    evidenceExists: () => Promise.resolve(false),
    movePoints: (scope, actor, id, input, now) =>
      executeFinancialPoints(actor, input, points, now, scope, id),
    readPointsReceipt: (scope, actor, ref) => readFinancialPointsReceipt(scope, actor, ref, points),
  }
  const budget = (input: Parameters<typeof operateBudget>[1]) =>
    operateBudget(owner, input, facts, 1)
  const root = { action: 'create', requestId: randomUUID(), amount: 100, enterpriseId } as const
  expect((await budget(root)).status).toBe('ok')
  expect((await budget(root)).status).toBe('ok')
  expect((await budget({ ...root, amount: 101 })).status).toBe('conflict')
  const allocate = {
    action: 'allocate',
    version: 0,
    parentVersion: 1,
    amount: 100,
    affiliationVersion: 1,
    ownerGeneration: 0,
    enterpriseId,
    organizationId,
  } as const
  expect((await budget({ ...allocate, requestId: randomUUID() })).status).toBe('ok')
  expect((await budget({ ...allocate, ...identity, requestId: randomUUID() })).status).toBe('ok')
  expect(
    (await operatePoints(owner, { action: 'create', enterpriseId, name: 'Awards' }, points, 1))
      .status,
  ).toBe('ok')
  expect(
    (
      await operatePoints(
        owner,
        {
          action: 'grant',
          enterpriseId,
          userId: member,
          requestId: randomUUID(),
          amount: 1,
          reason: 'bypass',
        },
        points,
        1,
      )
    ).status,
  ).toBe('forbidden')
  const id = stableTupleKey([repositoryId, member])
  const event = {
    id: randomUUID(),
    type: 'activity.checked-out',
    ownerId: organizationId,
    repositoryId,
    actorId: member,
    sessionId: id,
    occurredAt: 100,
    checkout: {
      enterpriseId,
      ownerGeneration: 1,
      affiliationVersion: 1,
      checkedInAt: 1,
      checkedOutAt: 100,
    },
  } as const
  const deliver = () => unitOfWork.run((scope) => receiveCheckout(scope, event, deps))
  const run = (input: Parameters<typeof operateDisbursement>[1], actor = owner, ports = deps) =>
    operateDisbursement(actor, input, ports, 200)
  const snapshot = () =>
    unitOfWork.run(async (scope) => {
      const store = firestorePoints(scope, enterpriseId)
      const account = await store.readAccount(member)
      const rows = await store.listTransactions(member)
      return {
        balance: account?.balance ?? 0,
        transactions: rows.length,
        consumed: (await firestoreBudget(scope).read(identity))?.consumed,
        state: (await firestoreDisbursements(scope).read(enterpriseId, id))?.state,
      }
    })
  return { identity, target, member, owner, id, deliver, run, snapshot, repository, deps }
}

test('checkout approval and compensation are atomic across retries and concurrent delivery', async () => {
  const { target, id, owner, member, deliver, run, snapshot, repository, deps } = await settlement()
  repository.ownerGeneration = 2
  await deliver()
  expect((await snapshot()).state).toBeUndefined()
  repository.ownerGeneration = 1
  await Promise.all([deliver(), deliver()])
  const empty = { state: 'pending', consumed: 0, balance: 0, transactions: 0 }
  expect(await snapshot()).toEqual(empty)
  const approve = { ...target, id, action: 'approve', version: 1, amount: 60 } as const
  expect((await run(approve, member)).status).toBe('forbidden')
  repository.ownerGeneration = 2
  expect((await run(approve)).status).toBe('forbidden')
  repository.ownerGeneration = 1
  await expect(
    run(approve, owner, {
      ...deps,
      disbursements: (scope) => ({
        ...deps.disbursements(scope),
        save: () => {
          throw Error('fault after ledger and budget writes')
        },
      }),
    }),
  ).rejects.toThrow('fault after ledger')
  expect(await snapshot()).toEqual(empty)
  const lost = async () => {
    expect((await run(approve)).status).toBe('ok')
    throw Error('response lost')
  }
  const [lostResponse, concurrent] = await Promise.allSettled([lost(), run(approve)])
  expect(lostResponse).toMatchObject({ status: 'rejected', reason: { message: 'response lost' } })
  expect(concurrent).toMatchObject({ status: 'fulfilled', value: { status: 'ok' } })
  expect((await run(approve)).status).toBe('ok')
  expect((await run({ ...approve, amount: 61 })).status).toBe('conflict')
  expect(await snapshot()).toEqual({
    state: 'executed',
    balance: 60,
    consumed: 60,
    transactions: 1,
  })
  const reverse = {
    ...target,
    id,
    action: 'reverse',
    version: 2,
    reason: 'duplicate award',
  } as const
  expect((await run(reverse, member)).status).toBe('forbidden')
  expect(
    (
      await run(reverse, owner, {
        ...deps,
        readPointsReceipt: () => Promise.resolve({ id: 'foreign', type: 'grant', delta: 60 }),
      })
    ).status,
  ).toBe('conflict')
  const results = await Promise.all([run(reverse), run(reverse)])
  expect(results.map((x) => x.status)).toEqual(['ok', 'ok'])
  expect((await run({ ...reverse, reason: 'different' })).status).toBe('conflict')
  await deliver()
  expect(await snapshot()).toEqual({ state: 'reversed', consumed: 0, balance: 0, transactions: 2 })
  expect(await run({ ...target, id, action: 'reconcile' }, member)).toMatchObject({
    status: 'ok',
    reconciliation: 'matched',
  })
})

test('competing rewards cannot consume the same remaining capacity', async () => {
  const { identity, run, snapshot, member } = await settlement()
  const grant = {
    ...identity,
    id: randomUUID(),
    action: 'grant',
    beneficiaryId: member,
    amount: 70,
    reason: 'reward',
  } as const
  const other = { ...grant, id: randomUUID() }
  const results = await Promise.all([run(grant), run(other)])
  expect(results.map((r) => r.status).sort()).toEqual(['conflict', 'ok'])
  const winner = results[0].status === 'ok' ? grant : other
  expect((await run(winner)).status).toBe('ok')
  expect((await run({ ...winner, amount: 71 })).status).toBe('conflict')
  expect(await snapshot()).toMatchObject({ consumed: 70, balance: 70, transactions: 1 })
})

test('fixed claim evidence survives replay and rejection without awarding points', async () => {
  const { identity, target, owner, member, run, snapshot, deps } = await settlement()
  const ports = { ...deps, evidenceExists: () => Promise.resolve(true) }
  const claim = {
    ...identity,
    id: randomUUID(),
    action: 'submit',
    amount: 27,
    reason: 'approved work',
    evidence: { fileId: 'f', revisionId: 'v1' },
  } as const
  const submit = () => run(claim, member, ports)
  expect((await submit()).status).toBe('ok')
  expect((await submit()).status).toBe('ok')
  expect(
    (await run({ ...claim, evidence: { fileId: 'f', revisionId: 'v2' } }, member, ports)).status,
  ).toBe('conflict')
  const review = { ...target, id: claim.id, action: 'approve', version: 1 } as const
  expect((await run(review, owner)).status).toBe('invalid')
  expect((await run({ ...review, amount: 99 }, owner, ports)).status).toBe('invalid')
  expect((await run({ ...review, action: 'reject' }, owner, ports)).status).toBe('ok')
  expect((await run(review, owner, ports)).status).toBe('conflict')
  expect(await submit()).toMatchObject({ status: 'ok', record: { state: 'rejected', version: 2 } })
  const another = { ...claim, id: randomUUID() }
  expect((await run(another, member, ports)).status).toBe('ok')
  const withdraw = { ...target, id: another.id, version: 1, action: 'withdraw' } as const
  expect((await run(withdraw, owner)).status).toBe('forbidden')
  expect((await run(withdraw, member)).status).toBe('ok')
  expect((await run(withdraw, member)).status).toBe('ok')
  expect(await snapshot()).toMatchObject({ consumed: 0, balance: 0, transactions: 0 })
})
