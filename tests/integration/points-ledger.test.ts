import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import { firestoreTest } from '../support/firestore.ts'
import { pointsForActor } from '../../src/bootstrap/operations/points/points.server.ts'
import { contract } from '../../src/contexts/points/contracts/operations/points/points.contract.ts'

/** Exercise the production composition and schemas against isolated Firestore. */
test('組織帳本原子提交、冪等、撤權、隔離及完整沖銷', async (t) => {
  const db = firestoreTest(t)
  const organizationId = 'organization:a'
  const owner = 'owner'
  const userId = 'member'
  const other = 'other'
  for (const uid of [owner, userId, other]) await db.doc('users/' + uid).set({ displayName: uid })
  const org = db.doc('accounts/' + organizationId)
  await org.set({
    version: 1,
    members: [owner, userId],
    directOwners: [owner],
    kind: 'Organization',
    name: 'A',
  })
  await db.doc('accounts/organization:b').set({
    version: 1,
    members: [owner, userId],
    directOwners: [owner],
    kind: 'Organization',
    name: 'B',
  })
  const run = async (subject: string, input: Record<string, unknown>) => {
    const data = v.parse(contract.input, {
      expectedSubject: subject,
      organizationId,
      userId,
      ...input,
    })
    return v.parse(contract.outputFor(data), await pointsForActor({ subject }, data, db))
  }
  const grant = { action: 'grant', amount: 100, reason: 'reward', requestId: randomUUID() }
  assert.equal((await run(userId, { action: 'create', name: 'Points' })).status, 'forbidden')
  assert.equal((await run(owner, grant)).status, 'not-found')
  assert.equal((await run(owner, { action: 'create', name: 'Points' })).status, 'ok')
  assert.equal((await run(owner, { action: 'create', name: 'Other' })).status, 'conflict')
  assert.equal((await run(userId, grant)).status, 'forbidden')
  assert.equal((await run(owner, { ...grant, userId: other })).status, 'forbidden')
  assert.equal((await run(other, { action: 'read' })).status, 'forbidden')
  assert.equal((await run(userId, { action: 'read', userId: owner })).status, 'forbidden')
  const grants = await Promise.all([run(owner, grant), run(owner, grant)])
  const first = grants[0]
  assert.ok(first.status === 'ok' && 'transaction' in first)
  assert.deepEqual(grants[0], grants[1])
  assert.equal((await run(owner, { ...grant, amount: 200 })).status, 'conflict')
  const debit = { action: 'deduct', amount: 80, reason: 'adjustment' }
  const debits = await Promise.all([
    run(owner, { ...debit, requestId: randomUUID() }),
    run(owner, { ...debit, requestId: randomUUID() }),
  ])
  assert.deepEqual(debits.map((r) => r.status).sort(), ['conflict', 'ok'])
  const reverseGrant = {
    action: 'reverse',
    transactionId: first.transaction.id,
    reason: 'correction',
  }
  assert.equal((await run(owner, reverseGrant)).status, 'conflict')
  const successfulDebit = debits.find((r) => r.status === 'ok' && 'transaction' in r)
  assert.ok(successfulDebit?.status === 'ok' && 'transaction' in successfulDebit)
  const reverse = {
    action: 'reverse',
    transactionId: successfulDebit.transaction.id,
    reason: 'correction',
  }
  const reversed = await Promise.all([run(owner, reverse), run(owner, reverse)])
  assert.equal(reversed[0].status, 'ok')
  assert.deepEqual(reversed[0], reversed[1])
  assert.equal((await run(owner, { ...reverse, reason: 'different' })).status, 'conflict')
  const ledger = await run(userId, { action: 'read' })
  assert.ok(ledger.status === 'ok' && 'account' in ledger)
  assert.equal(ledger.account.balance, 100)
  assert.equal(ledger.transactions.length, 3)
  assert.equal(
    ledger.transactions.reduce((sum, r) => sum + r.delta, 0),
    ledger.account.balance,
  )
  assert.deepEqual(ledger.members, [])
  assert.equal(
    (await run(owner, { action: 'create', name: 'B Points', organizationId: 'organization:b' }))
      .status,
    'ok',
  )
  const foreign = await run(userId, { action: 'read', organizationId: 'organization:b' })
  assert.ok(foreign.status === 'ok' && 'account' in foreign)
  assert.equal(foreign.account.balance, 0)
  assert.equal(
    (await run(owner, { ...reverse, organizationId: 'organization:b' })).status,
    'conflict',
  )
  await org.update({ members: [userId], directOwners: [userId], version: 2 })
  assert.equal((await run(owner, grant)).status, 'forbidden')
  assert.equal((await run(owner, { action: 'read' })).status, 'forbidden')
  assert.equal((await db.collection('pointsTransactions').get()).size, 3)
  await org.delete()
  assert.equal((await run(userId, { action: 'read' })).status, 'forbidden')
  assert.equal((await db.collection('pointsTransactions').get()).size, 3)
})
