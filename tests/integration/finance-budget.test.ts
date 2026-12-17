import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash, randomUUID } from 'node:crypto'
import * as v from 'valibot'
import { firestoreTest } from '../support/firestore.ts'
import { budgetForActor } from '../../src/bootstrap/operations/finance/budget.server.ts'
import { budgetDependencies } from '../../src/bootstrap/dependencies/resource/financial.server.ts'
import { firestoreUnitOfWork } from '../../src/infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { contract } from '../../src/contexts/resource/contracts/operations/budget/budget.contract.ts'

void test('企業與組織預算具名操作：原子撥配、回執、拒絕、並行與來源歸屬', async (t) => {
  const db = firestoreTest(t)
  const dependencies = budgetDependencies(firestoreUnitOfWork(db))
  const enterpriseId = 'enterprise:' + randomUUID()
  const organizationId = 'organization:' + randomUUID()
  const sibling = 'organization:' + randomUUID()
  const otherEnterprise = 'enterprise:' + randomUUID()
  const repositoryId = randomUUID()
  const owner = 'enterprise-owner',
    orgOwner = 'org-owner',
    member = 'member'
  await Promise.all(
    [owner, orgOwner, member].map((uid) => db.doc('users/' + uid).set({ displayName: uid })),
  )
  await db
    .doc('accounts/' + enterpriseId)
    .set({ version: 1, name: 'Enterprise', members: [owner], directOwners: [owner] })
  await db
    .doc('accounts/' + otherEnterprise)
    .set({ version: 1, name: 'Other', members: [owner], directOwners: [owner] })
  for (const id of [organizationId, sibling]) {
    await db.doc('accounts/' + id).set({
      version: 1,
      enterpriseId,
      enterpriseAffiliationVersion: 1,
      name: 'Org',
      members: [orgOwner, member],
      directOwners: [orgOwner],
    })
  }
  await db
    .doc('repositories/' + repositoryId)
    .set({ ownerId: organizationId, ownerGeneration: 1, name: 'Repo', visibility: 'private' })
  const run = async (subject: string, input: Record<string, unknown>) => {
    const data = v.parse(contract.input, {
      enterpriseId,
      expectedSubject: subject,
      ...(['allocate', 'reclaim'].includes(String(input.action)) && {
        affiliationVersion: 1,
        ownerGeneration: input.repositoryId ? 1 : 0,
      }),
      ...input,
    })
    return v.parse(contract.outputFor(data), await budgetForActor({ subject }, data, dependencies))
  }
  const read = async (subject: string, scope: Record<string, unknown> = {}) => {
    const result = await run(subject, { action: 'read', ...scope })
    assert.ok(result.status === 'ok' && 'budget' in result, JSON.stringify(result))
    return result
  }
  const create = { action: 'create', amount: 1000, requestId: randomUUID() }
  assert.equal((await run(orgOwner, create)).status, 'forbidden')
  assert.equal((await run(owner, { ...create, expectedSubject: member })).status, 'forbidden')
  const created = await run(owner, create)
  assert.equal(created.status, 'ok')
  assert.deepEqual(await run(owner, create), created)
  assert.equal((await run(owner, { ...create, amount: 1001 })).status, 'conflict')
  const receiptRef = (
    await db.collection('financeBudgetReceipts').where('requestId', '==', create.requestId).get()
  ).docs[0].ref
  const foreignId = randomUUID()
  await receiptRef.update({ requestId: foreignId })
  assert.equal((await run(owner, create)).status, 'conflict')
  assert.equal((await receiptRef.get()).get('requestId'), foreignId)
  assert.equal((await read(owner)).budget.version, 1)
  await receiptRef.update({ requestId: create.requestId })
  const allocation = {
    action: 'allocate',
    organizationId,
    amount: 800,
    version: 0,
    parentVersion: 1,
    requestId: randomUUID(),
  }
  const competing = { ...allocation, organizationId: sibling, requestId: randomUUID() }
  const results = await Promise.all([run(owner, allocation), run(owner, competing)])
  assert.equal(results.filter((r) => r.status === 'ok').length, 1)
  const winner = results[0].status === 'ok' ? allocation : competing
  const chosen = winner.organizationId
  assert.deepEqual(
    await run(owner, winner),
    results.find((r) => r.status === 'ok'),
  )
  assert.equal((await read(owner)).available, 200)
  // A child cannot be funded from a parent that no longer accounts for its existing allocation.
  const parent = (
    await db.collection('financeBudgets').where('enterpriseId', '==', enterpriseId).get()
  ).docs.find((row) => !row.get('organizationId'))!
  const receipts = await db.collection('financeBudgetReceipts').get()
  await parent.ref.update({ allocated: 1 })
  const inconsistent = {
    ...winner,
    version: 1,
    parentVersion: 2,
    amount: 10,
    requestId: randomUUID(),
  }
  assert.deepEqual(await run(owner, inconsistent), { status: 'conflict' })
  assert.equal((await read(owner)).budget.allocated, 1)
  assert.equal((await read(orgOwner, { organizationId: chosen })).budget.capacity, 800)
  assert.equal((await db.collection('financeBudgetReceipts').get()).size, receipts.size)
  await parent.ref.update({ allocated: 800 })
  const children = await run(owner, { action: 'list' })
  assert.ok('records' in children && children.records.length === 1)
  assert.equal(children.records[0].budget.organizationId, chosen)
  assert.equal((await run(member, { action: 'list', organizationId: chosen })).status, 'forbidden')
  assert.equal((await read(orgOwner, { organizationId: chosen })).budget.capacity, 800)
  assert.equal((await run(member, { action: 'read', organizationId: chosen })).status, 'forbidden')
  // If the sibling won the race, establish the repository under that same winning scope.
  await db.doc('repositories/' + repositoryId).update({ ownerId: chosen })
  const repoAllocation = {
    action: 'allocate',
    organizationId: chosen,
    repositoryId,
    amount: 500,
    version: 0,
    parentVersion: 1,
    requestId: randomUUID(),
  }
  assert.equal((await run(owner, repoAllocation)).status, 'forbidden')
  assert.equal((await run(orgOwner, repoAllocation)).status, 'ok')
  assert.equal((await read(orgOwner, { organizationId: chosen })).available, 300)
  assert.equal((await read(orgOwner, { organizationId: chosen, repositoryId })).available, 500)
  assert.equal(
    (await run(owner, { action: 'adjust', amount: 799, version: 2, requestId: randomUUID() }))
      .status,
    'conflict',
  )
  assert.equal(
    (
      await run(owner, {
        action: 'reclaim',
        organizationId: chosen,
        amount: 301,
        version: 2,
        parentVersion: 2,
        requestId: randomUUID(),
      })
    ).status,
    'conflict',
  )
  const reclaim = {
    action: 'reclaim',
    organizationId: chosen,
    repositoryId,
    amount: 200,
    version: 1,
    parentVersion: 2,
    requestId: randomUUID(),
  }
  const reclaimed = await run(orgOwner, reclaim)
  assert.equal(reclaimed.status, 'ok')
  assert.deepEqual(await run(orgOwner, reclaim), reclaimed)
  assert.equal((await read(orgOwner, { organizationId: chosen })).available, 500)
  assert.equal((await read(orgOwner, { organizationId: chosen, repositoryId })).available, 300)
  assert.equal((await read(owner)).available, 200)
  // Abort after staging both budget documents; the receipt and both states must remain unchanged.
  const beforeParent = await read(orgOwner, { organizationId: chosen })
  const beforeChild = await read(orgOwner, { organizationId: chosen, repositoryId })
  const beforeReceipts = (await db.collection('financeBudgetReceipts').get()).size
  const failing = {
    ...dependencies,
    store(scope: Parameters<typeof dependencies.store>[0]) {
      const store = dependencies.store(scope)
      return {
        ...store,
        createReceipt() {
          throw new Error('injected receipt failure')
        },
      }
    },
  }
  const failureInput = v.parse(contract.input, {
    enterpriseId,
    expectedSubject: orgOwner,
    action: 'allocate',
    organizationId: chosen,
    repositoryId,
    amount: 10,
    affiliationVersion: 1,
    ownerGeneration: 1,
    version: 2,
    parentVersion: 3,
    requestId: randomUUID(),
  })
  await assert.rejects(
    budgetForActor({ subject: orgOwner }, failureInput, failing),
    /injected receipt failure/,
  )
  assert.deepEqual(await read(orgOwner, { organizationId: chosen }), beforeParent)
  assert.deepEqual(await read(orgOwner, { organizationId: chosen, repositoryId }), beforeChild)
  assert.equal((await db.collection('financeBudgetReceipts').get()).size, beforeReceipts)
  const policy = {
    action: 'setCheckoutRate',
    organizationId: chosen,
    repositoryId,
    affiliationVersion: 1,
    ownerGeneration: 1,
    version: 2,
    requestId: randomUUID(),
    rate: { points: 8, intervalMinutes: 15 },
  }
  for (const actor of [member, owner]) assert.equal((await run(actor, policy)).status, 'forbidden')
  assert.equal((await run(orgOwner, { ...policy, ownerGeneration: 2 })).status, 'conflict')
  assert.equal((await run(orgOwner, { ...policy, affiliationVersion: 2 })).status, 'conflict')
  await db.doc('repositories/' + repositoryId).update({ archived: true })
  assert.equal((await run(orgOwner, policy)).status, 'forbidden')
  await db.doc('repositories/' + repositoryId).update({ archived: false })
  assert.deepEqual(await read(orgOwner, { organizationId: chosen, repositoryId }), beforeChild)
  await assert.rejects(
    budgetForActor(
      { subject: orgOwner },
      v.parse(contract.input, { ...policy, expectedSubject: orgOwner, enterpriseId }),
      failing,
    ),
    /injected receipt failure/,
  )
  assert.deepEqual(await read(orgOwner, { organizationId: chosen, repositoryId }), beforeChild)
  assert.equal((await db.collection('financeBudgetReceipts').get()).size, beforeReceipts)
  const [installed, replay] = await Promise.all([run(orgOwner, policy), run(orgOwner, policy)])
  assert.ok('receipt' in installed && installed.receipt.budgetVersion === 3)
  assert.deepEqual(replay, installed)
  assert.equal((await run(orgOwner, { ...policy, rate: null })).status, 'conflict')
  assert.equal((await run(orgOwner, { ...policy, requestId: randomUUID() })).status, 'conflict')
  const rated = await read(orgOwner, { organizationId: chosen, repositoryId, rateHistory: true })
  assert.equal(rated.rateChanges?.length, 1)
  assert.equal(rated.rateChanges[0].actorId, orgOwner)
  assert.deepEqual(rated.rateChanges[0].rate, policy.rate)
  assert.deepEqual(rated.checkoutRate, { ...policy.rate, version: 3 })
  assert.equal(rated.available, 300)
  assert.deepEqual(await read(orgOwner, { organizationId: chosen }), beforeParent)
  // Repository transfer and reaffiliation cannot silently adopt the old budget.
  await db.doc('repositories/' + repositoryId).update({ ownerGeneration: 2 })
  assert.equal(
    (await run(orgOwner, { action: 'read', organizationId: chosen, repositoryId })).status,
    'not-found',
  )
  assert.equal((await run(orgOwner, reclaim)).status, 'conflict')
  assert.equal((await run(orgOwner, policy)).status, 'conflict')
  const historical = {
    organizationId: chosen,
    repositoryId,
    affiliationVersion: 1,
    ownerGeneration: 1,
  }
  const historicalChildren = await run(orgOwner, { action: 'list', organizationId: chosen })
  assert.ok('records' in historicalChildren && historicalChildren.records.length === 1)
  assert.equal(historicalChildren.records[0].budget.ownerGeneration, 1)
  const oldRepo = await run(orgOwner, { ...historical, action: 'readHistorical' })
  assert.ok('budget' in oldRepo && oldRepo.budget.capacity === 300)
  assert.ok(!('checkoutRate' in oldRepo))
  const recovery = {
    ...historical,
    action: 'recover',
    amount: 300,
    version: 3,
    parentVersion: 3,
    requestId: randomUUID(),
  }
  assert.equal((await run(member, recovery)).status, 'forbidden')
  assert.equal((await run(owner, recovery)).status, 'forbidden')
  const recovered = await run(orgOwner, recovery)
  assert.equal(recovered.status, 'ok')
  assert.deepEqual(await run(orgOwner, recovery), recovered)
  assert.equal((await read(orgOwner, { organizationId: chosen })).available, 800)
  const newRepo = {
    ...repoAllocation,
    amount: 100,
    parentVersion: 4,
    requestId: randomUUID(),
    ownerGeneration: 2,
  }
  assert.equal((await run(orgOwner, { ...newRepo, ownerGeneration: 1 })).status, 'conflict')
  assert.equal((await run(orgOwner, newRepo)).status, 'ok')
  assert.equal(
    (await read(orgOwner, { organizationId: chosen, repositoryId })).budget.ownerGeneration,
    2,
  )
  await db
    .doc('accounts/' + chosen)
    .update({ enterpriseId: otherEnterprise, enterpriseAffiliationVersion: 2 })
  assert.equal((await run(owner, { action: 'read', organizationId: chosen })).status, 'forbidden')
  await db.doc('accounts/' + chosen).update({ enterpriseId, enterpriseAffiliationVersion: 3 })
  assert.equal(
    (await run(orgOwner, { action: 'read', organizationId: chosen })).status,
    'not-found',
  )
  const detachRecovery = {
    ...historical,
    ownerGeneration: 2,
    action: 'recover',
    amount: 100,
    version: 1,
    parentVersion: 5,
    requestId: randomUUID(),
  }
  assert.equal((await run(orgOwner, detachRecovery)).status, 'forbidden')
  const detachedChildren = await run(owner, {
    action: 'list',
    organizationId: chosen,
    affiliationVersion: 1,
  })
  assert.ok('records' in detachedChildren && detachedChildren.records.length === 2)
  assert.equal(
    (await run(orgOwner, { action: 'list', organizationId: chosen, affiliationVersion: 1 })).status,
    'forbidden',
  )
  assert.equal((await run(owner, detachRecovery)).status, 'ok')
  const recoverOrg = {
    action: 'recover',
    organizationId: chosen,
    affiliationVersion: 1,
    ownerGeneration: 0,
    amount: 800,
    version: 6,
    parentVersion: 2,
    requestId: randomUUID(),
  }
  assert.equal((await run(owner, recoverOrg)).status, 'ok')
  assert.equal((await run(owner, winner)).status, 'conflict')
  assert.equal((await read(owner)).available, 1000)
  const adjust = { action: 'adjust', amount: 1100, version: 3, requestId: randomUUID() }
  const adjusted = await run(owner, adjust)
  assert.equal(adjusted.status, 'ok')
  assert.deepEqual(await run(owner, adjust), adjusted)
  assert.equal((await read(owner)).available, 1100)
  assert.equal((await db.collection('pointsTransactions').get()).size, 0)
  assert.equal((await db.collection('pointsAccounts').get()).size, 0)
})

void test('預算契約拒絕非整數、負數與缺少重送識別', () => {
  const base = {
    action: 'create',
    enterpriseId: 'enterprise:' + randomUUID(),
    expectedSubject: 'owner',
    requestId: randomUUID(),
  }
  assert.equal(
    v.safeParse(contract.input, { ...base, amount: 1, organizationId: 'organization:a' }).success,
    false,
  )
  const policy = {
    ...base,
    action: 'setCheckoutRate',
    organizationId: 'organization:a',
    repositoryId: 'repo',
    affiliationVersion: 1,
    ownerGeneration: 1,
    version: 1,
    rate: null,
  }
  assert.equal(v.safeParse(contract.input, { ...policy, repositoryId: undefined }).success, false)
  assert.equal(v.safeParse(contract.input, { ...policy, rate: undefined }).success, false)
  for (const amount of [-1, 0, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(
      v.safeParse(contract.input, { ...policy, rate: { points: amount, intervalMinutes: 5 } })
        .success,
      false,
    )
    assert.equal(
      v.safeParse(contract.input, { ...policy, rate: { points: 5, intervalMinutes: amount } })
        .success,
      false,
    )
    assert.equal(v.safeParse(contract.input, { ...base, amount }).success, false)
  }
  assert.equal(
    v.safeParse(contract.input, { ...base, requestId: undefined, amount: 1 }).success,
    false,
  )
})

void test('共用持久化鍵保持既有編碼，撥配清單使用實體游標完整續頁', async (t) => {
  const db = firestoreTest(t)
  const dependencies = budgetDependencies(firestoreUnitOfWork(db))
  const enterpriseId = 'enterprise:' + randomUUID()
  const subject = 'owner'
  const oldKey = (tuple: Array<string | number | null>) =>
    createHash('sha256').update(JSON.stringify(tuple)).digest('hex')
  const rootKey = oldKey([enterpriseId, null, null, 0, 0])
  await db.doc('users/' + subject).set({ displayName: subject })
  await db
    .doc('accounts/' + enterpriseId)
    .set({ version: 1, name: 'Enterprise', members: [subject], directOwners: [subject] })
  const root = {
    enterpriseId,
    affiliationVersion: 0,
    ownerGeneration: 0,
    capacity: 26,
    allocated: 26,
    consumed: 0,
    version: 1,
  }
  const children = Array.from({ length: 26 }, (_, i) => ({
    enterpriseId,
    organizationId: 'organization:' + i,
    affiliationVersion: 1,
    ownerGeneration: 0,
    capacity: 1,
    allocated: 0,
    consumed: 0,
    version: 1,
  }))
  // Seed pre-refactor document keys, then reread and write through the official source operation.
  const batch = db.batch()
  batch.set(db.doc('financeBudgets/' + rootKey), root)
  for (const child of children) {
    batch.set(
      db.doc('financeBudgets/' + oldKey([enterpriseId, child.organizationId, null, 1, 0])),
      { ...child, parentKey: rootKey },
    )
  }
  await batch.commit()
  const run = async (input: object) => {
    const data = v.parse(contract.input, { expectedSubject: subject, enterpriseId, ...input })
    return v.parse(contract.outputFor(data), await budgetForActor({ subject }, data, dependencies))
  }
  const first = await run({ action: 'list' })
  assert.ok('records' in first && first.records.length === 25 && first.nextCursor)
  const second = await run({ action: 'list', after: first.nextCursor })
  assert.ok('records' in second && second.records.length === 1 && second.nextCursor === null)
  assert.deepEqual(
    new Set([...first.records, ...second.records].map((row) => row.budget.organizationId)),
    new Set(children.map((child) => child.organizationId)),
  )
  const requestId = randomUUID()
  const adjusted = await run({ action: 'adjust', amount: 30, version: 1, requestId })
  assert.equal(adjusted.status, 'ok')
  assert.deepEqual(await run({ action: 'adjust', amount: 30, version: 1, requestId }), adjusted)
  assert.equal((await db.doc('financeBudgets/' + rootKey).get()).get('capacity'), 30)
  assert.equal(
    (await db.doc('financeBudgetReceipts/' + oldKey([enterpriseId, requestId])).get()).exists,
    true,
  )
  assert.equal((await db.collection('financeBudgets').get()).size, 27)
})
