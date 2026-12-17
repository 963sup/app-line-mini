import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import * as v from 'valibot'
import { firestoreTest } from '../support/firestore.ts'
import { pointsForActor } from '../../src/bootstrap/operations/points/points.server.ts'
import { pointsDependencies } from '../../src/bootstrap/dependencies/resource/financial.server.ts'
import { firestoreUnitOfWork } from '../../src/infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import type { UnitOfWork } from '../../src/core/transaction/unit-of-work.ts'
import type { PointsStore } from '../../src/contexts/resource/contracts/persistence.ts'
import { firestorePoints } from '../../src/infrastructure/persistence/resource/firestore/points.server.ts'
import { contract } from '../../src/contexts/resource/contracts/operations/points/points.contract.ts'
import { firestoreOwnership } from '../../src/infrastructure/persistence/iam/firestore/ownership.server.ts'

/** Independent compatibility oracle for the persisted account and receipt tuples. */
const key = (parts: Array<string>) =>
  createHash('sha256').update(JSON.stringify(parts)).digest('hex')

/** Exercise source authorization, the public schemas and atomic enterprise ledger against isolated Firestore. */
void test('企業統一發行、組織委派、跨組織累積、撤權、沖銷與歷史隔離', async (t) => {
  const db = firestoreTest(t)
  const dependencies = pointsDependencies(firestoreUnitOfWork(db))
  const enterpriseId = 'enterprise:' + randomUUID()
  const secondEnterprise = 'enterprise:' + randomUUID()
  const orgA = 'organization:' + randomUUID()
  const orgB = 'organization:' + randomUUID()
  const independent = 'organization:' + randomUUID()
  const owner = 'enterprise-owner',
    a = 'org-a-owner',
    b = 'org-b-owner',
    userId = 'member',
    other = 'other'
  for (const uid of [owner, a, b, userId, other])
    await db.doc('users/' + uid).set({ displayName: uid })
  await Promise.all([
    db
      .doc('accounts/' + enterpriseId)
      .set({ version: 1, members: [owner], directOwners: [owner], name: 'Enterprise' }),
    db.doc('accounts/' + secondEnterprise).set({
      version: 1,
      members: [owner, userId],
      directOwners: [owner],
      name: 'Other enterprise',
    }),
    db
      .doc('accounts/' + orgA)
      .set({ version: 1, enterpriseId, members: [a, userId], directOwners: [a], name: 'A' }),
    db
      .doc('accounts/' + orgB)
      .set({ version: 1, enterpriseId, members: [b, userId, other], directOwners: [b], name: 'B' }),
    db
      .doc('accounts/' + independent)
      .set({ version: 1, members: [a, userId], directOwners: [a], name: 'Independent' }),
  ])
  const run = async (subject: string, input: Record<string, unknown>) => {
    const data = v.parse(contract.input, {
      expectedSubject: subject,
      enterpriseId,
      userId,
      ...input,
    })
    return v.parse(contract.outputFor(data), await pointsForActor({ subject }, data, dependencies))
  }
  const grant = { action: 'grant', amount: 100, reason: 'reward', requestId: randomUUID() }
  assert.equal((await run(a, { action: 'create', name: 'Points' })).status, 'forbidden')
  assert.equal(
    (
      await run(a, {
        action: 'create',
        enterpriseId: undefined,
        organizationId: independent,
        name: 'Legacy',
      })
    ).status,
    'forbidden',
  )
  const summary = { action: 'read', balanceOnly: true }
  assert.deepEqual(await run(userId, summary), { status: 'ok', balance: null })
  assert.equal((await run(owner, grant)).status, 'not-found')
  assert.equal((await run(owner, { action: 'create', name: 'Points' })).status, 'ok')
  assert.equal((await run(owner, { action: 'create', name: 'Other' })).status, 'conflict')
  assert.equal((await run(a, { ...grant, organizationId: orgA })).status, 'forbidden')
  assert.deepEqual(await run(userId, summary), { status: 'ok', balance: 0 })
  assert.equal((await run(owner, summary)).status, 'forbidden')
  assert.equal((await run(userId, { ...summary, organizationId: orgA })).status, 'forbidden')
  const authorize = (
    subject: string,
    organizationId: string,
    enabled = true,
    expectedVersion = 0,
  ) => run(subject, { action: 'authorize', organizationId, enabled, expectedVersion })
  assert.equal((await authorize(a, orgA)).status, 'forbidden')
  assert.equal((await authorize(owner, independent)).status, 'forbidden')
  assert.equal((await authorize(owner, orgA)).status, 'ok')
  assert.equal((await authorize(owner, orgB)).status, 'ok')
  const delegatedRead = await run(a, { action: 'read', organizationId: orgA })
  assert.ok('account' in delegatedRead)
  assert.equal(delegatedRead.account, null)
  assert.deepEqual(delegatedRead.transactions, [])
  assert.equal(delegatedRead.canGrant, true)
  assert.equal(
    (await run(a, { ...grant, organizationId: orgA, userId: other })).status,
    'forbidden',
  )
  assert.equal((await run(a, { ...grant, organizationId: orgB })).status, 'forbidden')
  assert.equal((await run(userId, { ...grant, organizationId: orgA })).status, 'forbidden')
  assert.equal((await run(userId, { action: 'read', userId: a })).status, 'forbidden')
  const first = await Promise.all([
    run(a, { ...grant, organizationId: orgA }),
    run(a, { ...grant, organizationId: orgA }),
  ])
  assert.ok('receipt' in first[0])
  const holderKey = key([enterpriseId, userId])
  assert.equal(first[0].receipt.id, key([holderKey, 'request', grant.requestId]))
  assert.equal('balanceAfter' in first[0].receipt, false)
  assert.deepEqual(first[0], first[1])
  assert.deepEqual(await run(userId, summary), { status: 'ok', balance: 100 })
  assert.equal((await run(a, { ...grant, organizationId: orgA, amount: 200 })).status, 'conflict')
  assert.equal((await run(b, { ...grant, organizationId: orgB })).status, 'conflict')
  const second = await run(b, {
    ...grant,
    amount: 200,
    requestId: randomUUID(),
    organizationId: orgB,
  })
  assert.ok('receipt' in second)
  assert.equal(
    (await run(a, { ...grant, organizationId: orgA, action: 'deduct' })).status,
    'forbidden',
  )
  assert.equal(
    (
      await run(a, {
        action: 'reverse',
        organizationId: orgA,
        transactionId: first[0].receipt.id,
        reason: 'correction',
      })
    ).status,
    'forbidden',
  )
  const ledger = await run(userId, { action: 'read' })
  assert.ok('account' in ledger && ledger.account)
  assert.equal(ledger.account.balance, 300)
  assert.deepEqual(
    ledger.transactions.map((row) =>
      'sourceOrganizationId' in row ? row.sourceOrganizationId : null,
    ),
    [orgB, orgA],
  )
  const debit = { action: 'deduct', amount: 250, reason: 'adjustment' }
  const debits = await Promise.all([
    run(owner, { ...debit, requestId: randomUUID() }),
    run(owner, { ...debit, requestId: randomUUID() }),
  ])
  assert.deepEqual(debits.map((r) => r.status).sort(), ['conflict', 'ok'])
  const successful = debits.find((r) => r.status === 'ok' && 'transaction' in r)
  assert.ok(successful && 'transaction' in successful)
  const reverse = {
    action: 'reverse',
    transactionId: successful.transaction.id,
    reason: 'correction',
  }
  const reversal = await run(owner, reverse)
  assert.equal(reversal.status, 'ok')
  assert.ok('transaction' in reversal)
  assert.equal(reversal.transaction.id, key([holderKey, 'reverse', successful.transaction.id]))
  assert.equal((await run(owner, reverse)).status, 'ok')
  assert.equal((await run(owner, { ...reverse, reason: 'different' })).status, 'conflict')
  assert.equal(
    (await run(owner, { action: 'create', enterpriseId: secondEnterprise, name: 'Other' })).status,
    'ok',
  )
  assert.equal(
    (await run(owner, { ...reverse, enterpriseId: secondEnterprise })).status,
    'conflict',
  )
  const foreign = await run(userId, { action: 'read', enterpriseId: secondEnterprise })
  assert.ok('account' in foreign && foreign.account)
  assert.equal(foreign.account.balance, 0)
  // Revocation denies even an otherwise matching committed receipt.
  assert.equal((await authorize(owner, orgA, false, 1)).status, 'ok')
  assert.equal((await run(a, { ...grant, organizationId: orgA })).status, 'forbidden')
  assert.equal((await authorize(owner, orgA, true, 1)).status, 'conflict')
  assert.equal((await authorize(owner, orgA, true, 2)).status, 'ok')
  const ownership = firestoreOwnership(db)
  assert.ok(await ownership.save(orgA, 1, { enterpriseId: null }))
  assert.equal((await run(a, { ...grant, organizationId: orgA })).status, 'forbidden')
  assert.ok(await ownership.save(orgA, 2, { enterpriseId }))
  assert.equal(
    (await run(a, { ...grant, requestId: randomUUID(), organizationId: orgA })).status,
    'forbidden',
  )
  assert.equal((await authorize(owner, orgA, true, 3)).status, 'ok')
  assert.equal((await run(a, { ...grant, organizationId: orgA })).status, 'ok')
  await db.doc('accounts/' + orgA).update({ members: [a] })
  await db.doc('accounts/' + orgB).update({ members: [b, other] })
  assert.equal((await run(a, { ...grant, organizationId: orgA })).status, 'forbidden')
  const retained = await run(userId, { action: 'read' })
  assert.ok('account' in retained && retained.account)
  assert.equal(retained.account.balance, 300)
  assert.equal((await run(owner, { ...grant, requestId: randomUUID() })).status, 'forbidden')
  const wallets = await run(userId, { action: 'list' })
  assert.ok('enterpriseIds' in wallets)
  assert.ok(wallets.enterpriseIds.includes(enterpriseId))
  assert.equal((await db.collection('pointsTransactions').get()).size, 4)
})

/** Original organization hashes and document fields remain byte-for-byte unchanged. */
void test('舊組織帳本唯讀，企業建立不搬移既有餘額', async (t) => {
  const db = firestoreTest(t)
  const dependencies = pointsDependencies(firestoreUnitOfWork(db))
  const organizationId = 'organization:' + randomUUID(),
    enterpriseId = 'enterprise:' + randomUUID(),
    userId = 'holder'
  await db.doc('users/' + userId).set({ displayName: userId })
  await db
    .doc('accounts/' + organizationId)
    .set({ version: 1, enterpriseId, members: [userId], directOwners: [userId] })
  await db
    .doc('accounts/' + enterpriseId)
    .set({ version: 1, members: [userId], directOwners: [userId] })
  const program = db.doc('pointsPrograms/' + key([organizationId]))
  const account = db.doc('pointsAccounts/' + key([organizationId, userId]))
  const original = { organizationId, userId, balance: 17, version: 1 }
  await program.set({ organizationId, name: '舊制', createdBy: userId, createdAt: 1 })
  await account.set(original)
  const run = async (input: Record<string, unknown>) => {
    const data = v.parse(contract.input, { expectedSubject: userId, userId, ...input })
    return v.parse(
      contract.outputFor(data),
      await pointsForActor({ subject: userId }, data, dependencies),
    )
  }
  const history = await run({ action: 'read', organizationId })
  assert.ok('account' in history && history.account)
  assert.equal(history.account.balance, 17)
  assert.equal(history.legacy, true)
  assert.equal(history.canManage, false)
  assert.equal(
    (
      await run({
        action: 'grant',
        organizationId,
        amount: 1,
        reason: 'forbidden',
        requestId: randomUUID(),
      })
    ).status,
    'forbidden',
  )
  assert.equal((await run({ action: 'create', enterpriseId, name: '新制' })).status, 'ok')
  const next = await run({ action: 'read', enterpriseId })
  assert.ok('account' in next && next.account)
  assert.equal(next.account.balance, 0)
  assert.deepEqual((await account.get()).data(), original)
  const wallets = await run({ action: 'list' })
  assert.ok('legacyOrganizationIds' in wallets)
  assert.deepEqual(wallets.legacyOrganizationIds, [organizationId])
})

/** A new transaction between pages must not duplicate or skip an older ledger entry. */
void test('企業帳本以序號分頁，跨來源且新交易不改變較早游標', async (t) => {
  const db = firestoreTest(t)
  const dependencies = pointsDependencies(firestoreUnitOfWork(db))
  const enterpriseId = 'enterprise:' + randomUUID()
  const organizationId = 'organization:' + randomUUID()
  const userId = 'holder'
  await db.doc('users/' + userId).set({ displayName: userId })
  await db
    .doc('accounts/' + enterpriseId)
    .set({ version: 1, members: [userId], directOwners: [userId] })
  await db
    .doc('accounts/' + organizationId)
    .set({ version: 1, enterpriseId, members: [userId], directOwners: [userId] })
  const accountId = key([enterpriseId, userId])
  const batch = db.batch()
  batch.create(db.doc('pointsPrograms/' + key([enterpriseId])), {
    enterpriseId,
    name: 'Points',
    createdBy: userId,
    createdAt: 1,
  })
  batch.create(db.doc('pointsAccounts/' + accountId), {
    enterpriseId,
    userId,
    balance: 51,
    version: 51,
  })
  for (let version = 1; version <= 51; version++) {
    const id = key([accountId, 'request', randomUUID()])
    batch.create(db.doc('pointsTransactions/' + id), {
      id,
      accountId,
      enterpriseId,
      userId,
      actorId: userId,
      type: 'grant',
      delta: 1,
      reason: 'fixture',
      balanceAfter: version,
      version,
      occurredAt: version,
      ...(version % 2 === 0 && { sourceOrganizationId: organizationId }),
    })
  }
  await batch.commit()
  const run = async (input: Record<string, unknown>) => {
    const data = v.parse(contract.input, {
      expectedSubject: userId,
      enterpriseId,
      userId,
      ...input,
    })
    return v.parse(
      contract.outputFor(data),
      await pointsForActor({ subject: userId }, data, dependencies),
    )
  }
  const first = await run({ action: 'read' })
  assert.ok('account' in first && first.account)
  assert.equal(first.account.balance, 51)
  assert.equal(first.transactions.length, 50)
  assert.equal(first.nextCursor, 2)
  assert.equal(
    (await run({ action: 'grant', requestId: randomUUID(), amount: 1, reason: 'new' })).status,
    'ok',
  )
  const second = await run({ action: 'read', beforeVersion: first.nextCursor })
  assert.ok('account' in second && second.account)
  assert.equal(second.account.balance, 52)
  assert.deepEqual(
    second.transactions.map(({ version }) => version),
    [1],
  )
  assert.equal(second.nextCursor, null)
  assert.equal(
    new Set([...first.transactions, ...second.transactions].map(({ id }) => id)).size,
    51,
  )
})

/** The native UoW must roll back the whole operation even after both ledger writes are staged. */
void test('Unit of Work 回滾、失敗傳遞與作用域失效；成功後餘額及交易不可拆分', async (t) => {
  const db = firestoreTest(t)
  const unit = firestoreUnitOfWork(db)
  const dependencies = pointsDependencies(unit)
  const enterpriseId = 'enterprise:' + randomUUID(),
    userId = 'owner'
  await db.doc('users/' + userId).set({ displayName: userId })
  await db
    .doc('accounts/' + enterpriseId)
    .set({ version: 1, members: [userId], directOwners: [userId] })
  const run = async (input: Record<string, unknown>, uow = unit) => {
    const data = v.parse(contract.input, {
      expectedSubject: userId,
      enterpriseId,
      userId,
      ...input,
    })
    return v.parse(
      contract.outputFor(data),
      await pointsForActor({ subject: userId }, data, pointsDependencies(uow)),
    )
  }
  assert.equal((await run({ action: 'create', name: 'Points' })).status, 'ok')
  let expired: PointsStore | undefined
  const failure = new Error('rollback after staged writes')
  const rollback: UnitOfWork = {
    run: (work) =>
      unit.run(async (scope) => {
        expired = firestorePoints(scope, enterpriseId)
        const result = await work(scope)
        assert.ok(
          result && typeof result === 'object' && 'status' in result && result.status === 'ok',
        )
        throw failure
      }),
  }
  const grant = { action: 'grant', requestId: randomUUID(), amount: 50, reason: 'grant' }
  await assert.rejects(run(grant, rollback), (error) => error === failure)
  assert.equal((await db.collection('pointsAccounts').get()).size, 0)
  assert.equal((await db.collection('pointsTransactions').get()).size, 0)
  assert.ok(expired)
  await assert.rejects(expired.readAccount(userId), /交易範圍已結束/)
  const committed = await run(grant)
  assert.ok('transaction' in committed)
  const original = committed.transaction
  const account = (await db.collection('pointsAccounts').get()).docs[0].data()
  // An attempted duplicate immutable receipt must abort a staged balance overwrite as well.
  await assert.rejects(
    unit.run(async (scope) => {
      const store = dependencies.store(scope, enterpriseId)
      const current = await store.readAccount(userId)
      assert.ok(current)
      await store.append({ ...current, balance: 999, version: current.version + 1 }, original)
    }),
  )
  assert.deepEqual((await db.collection('pointsAccounts').get()).docs[0].data(), account)
  assert.equal((await db.collection('pointsTransactions').get()).size, 1)
  assert.deepEqual(await run(grant), committed)

  // Simulate an inconsistent snapshot without modifying an immutable receipt.
  const wallet = (await db.collection('pointsAccounts').get()).docs[0].ref
  const mismatch = { ...account, userId: 'different-holder' }
  await wallet.set(mismatch)
  assert.deepEqual(await run({ action: 'read' }), { status: 'conflict' })
  assert.deepEqual(await run({ ...grant, requestId: randomUUID() }), { status: 'conflict' })
  assert.deepEqual((await wallet.get()).data(), mismatch)
  assert.equal((await db.collection('pointsAccounts').get()).size, 1)
  assert.equal((await db.collection('pointsTransactions').get()).size, 1)
  await wallet.set(account)
  const restored = await run({ action: 'read' })
  assert.ok('account' in restored && restored.account)
  assert.equal(restored.account.balance, original.balanceAfter)
  let completed: PointsStore | undefined
  await unit.run(async (scope) => {
    completed = firestorePoints(scope, enterpriseId)
    await completed.readAccount(userId)
  })
  assert.ok(completed)
  await assert.rejects(completed.readAccount(userId), /交易範圍已結束/)
})

/** Concurrency correctness, not a production throughput benchmark. */
void test('多帳戶並行各自提交；同帳戶並行累積且序號連續', async (t) => {
  const db = firestoreTest(t)
  const dependencies = pointsDependencies(firestoreUnitOfWork(db))
  const enterpriseId = 'enterprise:' + randomUUID(),
    owner = 'owner'
  const users = ['user-a', 'user-b', 'user-c', 'user-d']
  await Promise.all(
    [owner, ...users].map((uid) => db.doc('users/' + uid).set({ displayName: uid })),
  )
  await db
    .doc('accounts/' + enterpriseId)
    .set({ version: 1, members: [owner, ...users], directOwners: [owner] })
  const run = async (subject: string, input: Record<string, unknown>) => {
    const data = v.parse(contract.input, { expectedSubject: subject, enterpriseId, ...input })
    return v.parse(contract.outputFor(data), await pointsForActor({ subject }, data, dependencies))
  }
  assert.equal((await run(owner, { action: 'create', name: 'Points' })).status, 'ok')
  const grant = (userId: string) =>
    run(owner, { action: 'grant', userId, requestId: randomUUID(), amount: 10, reason: 'parallel' })
  const parallel = await Promise.all(users.map(grant))
  assert.ok(parallel.every((r) => r.status === 'ok'))
  const same = await Promise.all([grant(users[0]), grant(users[0]), grant(users[0])])
  assert.ok(same.every((r) => r.status === 'ok'))
  for (const [index, userId] of users.entries()) {
    const result = await run(userId, { action: 'read', userId })
    assert.ok('account' in result && result.account)
    const count = index === 0 ? 4 : 1
    assert.equal(result.account.balance, count * 10)
    assert.equal(result.account.version, count)
    assert.deepEqual(
      result.transactions.map((entry) => entry.version),
      Array.from({ length: count }, (_, i) => count - i),
    )
    assert.equal(
      result.transactions.reduce((sum, entry) => sum + entry.delta, 0),
      result.account.balance,
    )
  }
  assert.equal((await db.collection('pointsTransactions').get()).size, 7)
})
