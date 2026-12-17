import assert from 'node:assert/strict'
import test from 'node:test'
import { transactionScopeBrand } from '../../../../../core/transaction/scope.ts'
import type { TransactionScope } from '../../../../../core/transaction/scope.ts'
import { pointsReceiptIdentity } from '../../../contracts/persistence.ts'
import { executeFinancialPoints, operatePoints } from '../../../contracts/application.ts'
import type { PointsDependencies, PointsOperation } from '../../../contracts/application.ts'
import type {
  PointsAccount,
  PointsAuthorization,
  PointsProgram,
  PointsStore,
  PointsTransaction,
} from '../../../contracts/persistence.ts'

/** A second, in-memory port implementation proves the use case does not need a database or SDK. */
void test('同一個純 Points 用例可在非 Firestore Adapter 執行，委派寫入無多餘名冊掃描', async () => {
  const enterpriseId = 'enterprise:example',
    organizationId = 'organization:a'
  const member = 'member',
    owner = 'owner',
    delegate = 'delegate'
  const facts = new Map([
    [enterpriseId, { members: [owner], directOwners: [owner] }],
    [organizationId, { members: [delegate, member], directOwners: [delegate], enterpriseId }],
  ])
  let program: PointsProgram | undefined
  const accounts = new Map<string, PointsAccount>()
  const transactions = new Map<string, PointsTransaction>()
  let authorization: PointsAuthorization | undefined
  let active: TransactionScope | undefined
  let membershipReads = 0
  let budgetReads = 0
  let governed = false
  const check = (scope: TransactionScope) => assert.equal(scope, active)
  const dependencies: PointsDependencies = {
    requiresBudget(scope) {
      return Promise.try(() => {
        check(scope)
        budgetReads++
        return governed
      })
    },
    unitOfWork: {
      async run(work) {
        const scope: TransactionScope = { [transactionScopeBrand]: true }
        active = scope
        try {
          return await work(scope)
        } finally {
          active = undefined
        }
      },
    },
    store(scope, issuer): PointsStore {
      check(scope)
      assert.equal(issuer, enterpriseId)
      return {
        readProgram() {
          return Promise.try(() => {
            check(scope)
            return program
          })
        },
        createProgram(value) {
          check(scope)
          program = value
        },
        readAccount(user) {
          return Promise.try(() => {
            check(scope)
            return accounts.get(user)
          })
        },
        listTransactions(user, before) {
          return Promise.try(() => {
            check(scope)
            return [...transactions.values()]
              .filter(
                (entry) =>
                  entry.userId === user && (before === undefined || entry.version < before),
              )
              .sort((a, b) => b.version - a.version)
              .slice(0, 51)
          })
        },
        transactionId(user, change) {
          return [user, ...pointsReceiptIdentity(change)].join('/')
        },
        readTransaction(id) {
          return Promise.try(() => {
            check(scope)
            return transactions.get(id)
          })
        },
        readAuthorization() {
          return Promise.try(() => {
            check(scope)
            return authorization
          })
        },
        saveAuthorization(value) {
          check(scope)
          authorization = value
        },
        append(account, transaction) {
          return Promise.try(() => {
            check(scope)
            assert.ok(!transactions.has(transaction.id))
            accounts.set(account.userId, account)
            transactions.set(transaction.id, transaction)
          })
        },
      }
    },
    listWallets(scope, userId) {
      return Promise.try(() => {
        check(scope)
        return [...accounts.values()].filter((entry) => entry.userId === userId)
      })
    },
    userExists(scope, uid) {
      return Promise.try(() => {
        check(scope)
        return [member, owner, delegate].includes(uid)
      })
    },
    ownership(scope, id) {
      return Promise.try(() => {
        check(scope)
        return facts.get(id)
      })
    },
    memberships(scope, uid) {
      return Promise.try(() => {
        check(scope)
        membershipReads++
        return uid === member ? [{ id: organizationId, enterpriseId }] : []
      })
    },
    organizations(scope) {
      return Promise.try(() => {
        check(scope)
        return [organizationId]
      })
    },
    isMember(uid, entry) {
      return entry?.members.includes(uid) === true
    },
    mayManage(uid, entry) {
      return entry.members.includes(uid) && entry.directOwners.includes(uid)
    },
  }
  const run = (actor: string, intent: PointsOperation) =>
    operatePoints(actor, intent, dependencies, 123)
  assert.equal((await run(owner, { action: 'create', enterpriseId, name: 'Points' })).status, 'ok')
  assert.equal(
    (
      await run(owner, {
        action: 'authorize',
        enterpriseId,
        organizationId,
        enabled: true,
        expectedVersion: 0,
      })
    ).status,
    'ok',
  )
  const grant = {
    action: 'grant',
    enterpriseId,
    organizationId,
    userId: member,
    requestId: 'request-a',
    amount: 100,
    reason: 'reward',
  } as const
  const first = await run(delegate, grant)
  assert.ok('receipt' in first && first.receipt)
  assert.equal(first.receipt.occurredAt, 123)
  assert.equal('balanceAfter' in first.receipt, false)
  assert.deepEqual(await run(delegate, grant), first)
  assert.equal(
    membershipReads,
    0,
    'delegated grant needs only issuer/source facts, not all actor memberships',
  )
  assert.equal((await run(delegate, { ...grant, amount: 101 })).status, 'conflict')
  assert.equal((await run(delegate, { ...grant, action: 'deduct' })).status, 'forbidden')
  const read = await run(member, { action: 'read', enterpriseId, userId: member })
  assert.ok('account' in read && read.account)
  assert.equal(read.account.balance, 100)
  assert.equal(read.account.version, 1)
  assert.equal(read.transactions.length, 1)
  assert.equal(membershipReads, 1, 'reuse the holder membership lookup within the same attempt')

  const newGrant = { ...grant, requestId: 'new' }
  const query = { action: 'read', enterpriseId, userId: member } as const
  const snapshot = accounts.get(member)!
  const receipt = transactions.get(first.receipt.id)!
  const originalProgram = program!
  const originalAuthorization = authorization!
  for (const wrong of [
    { ...snapshot, userId: owner },
    { ...snapshot, enterpriseId: 'enterprise:other', organizationId: undefined },
  ]) {
    accounts.set(member, wrong)
    assert.deepEqual(await run(member, query), { status: 'conflict' })
    assert.deepEqual(await run(delegate, newGrant), { status: 'conflict' })
  }
  accounts.set(member, snapshot)
  program = { ...originalProgram, enterpriseId: 'enterprise:other', organizationId: undefined }
  assert.deepEqual(await run(member, query), { status: 'conflict' })
  assert.deepEqual(await run(delegate, newGrant), { status: 'conflict' })
  program = originalProgram
  for (const wrong of [
    { ...originalAuthorization, organizationId: 'organization:b' },
    { ...originalAuthorization, enterpriseId: 'enterprise:other' },
  ]) {
    authorization = wrong
    assert.deepEqual(await run(delegate, newGrant), { status: 'conflict' })
    assert.deepEqual(
      await run(owner, {
        action: 'authorize',
        enterpriseId,
        organizationId,
        enabled: false,
        expectedVersion: wrong.version,
      }),
      { status: 'conflict' },
    )
    assert.equal(authorization, wrong)
  }
  authorization = originalAuthorization
  transactions.set(receipt.id, { ...receipt, id: 'different' })
  assert.deepEqual(await run(delegate, grant), { status: 'conflict' })
  transactions.set(receipt.id, {
    ...receipt,
    enterpriseId: 'enterprise:other',
    organizationId: undefined,
  })
  assert.deepEqual(await run(member, query), { status: 'conflict' })
  transactions.set(receipt.id, receipt)
  assert.deepEqual(await run(member, query), read)
  assert.equal(transactions.size, 1)
  assert.equal(accounts.size, 1)
  governed = true
  assert.deepEqual(await run(delegate, grant), first)
  assert.deepEqual(await run(delegate, newGrant), { status: 'forbidden' })
  assert.equal(transactions.size, 1)
  budgetReads = 0
  const paid = await dependencies.unitOfWork.run((scope) =>
    executeFinancialPoints(delegate, newGrant, dependencies, 123, scope, 'finance-intent'),
  )
  assert.equal(paid.status, 'ok')
  assert.equal(budgetReads, 1, '同一次發點只需查核一次根預算')
  assert.equal(transactions.size, 2)
  assert.equal(accounts.get(member)?.balance, 200)
})

void test('費用單筆、分頁與彙總共用來源歸屬，換手後不讀申報與收據', async () => {
  const { repositoryExpenses } =
    await import('../../../application/services/financial/repository-expenses.ts')
  const ref = { ownerId: 'organization:old', repositoryId: 'repo', id: 'id' }
  const claims = repositoryExpenses('actor', {
    repository: () =>
      Promise.resolve({
        ownerId: 'organization:new',
        ownerGeneration: 3,
        archived: false,
        ownerAccess: { canManage: true },
      }),
    list: () => assert.fail('no list across owners'),
    store: () => assert.fail('no store across owners'),
    evidence: () => assert.fail('no evidence across owners'),
  })
  assert.deepEqual(await claims.operate({ ...ref, action: 'read' }), { status: 'not-found' })
  assert.deepEqual(await claims.list(ref), { status: 'not-found' })
  assert.deepEqual(await claims.summary([ref]), { status: 'ok', totals: [] })
})
