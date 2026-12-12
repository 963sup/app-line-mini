import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../support/firestore.ts'
import type { TransactionScope } from '../../src/core/transaction/scope.ts'
import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../src/infrastructure/integrations/firebase/admin/firestore/unit-of-work.server.ts'
import { firestoreTransaction } from '../../src/infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'

test('native read/write modes, scope lifetime and rollback preserve provider guarantees', async (t) => {
  const db = firestoreTest(t)
  const ref = db.doc('fixtures/one'),
    other = db.doc('fixtures/two')
  await Promise.all([ref.set({ value: 1 }), other.set({ value: 1 })])
  const uow = firestoreUnitOfWork(db)
  let readScope: TransactionScope | undefined, writeScope: TransactionScope | undefined
  const result = await readFirestoreSnapshot(db, async (scope) => {
    readScope = scope
    const { db: bound, transaction } = firestoreTransaction(scope)
    assert.equal(bound, db)
    return (await transaction.getAll(ref, other)).map((doc) => doc.get('value'))
  })
  assert.deepEqual(result, [1, 1])
  assert.throws(() => firestoreTransaction(readScope!), /交易範圍已結束/)
  await assert.rejects(
    readFirestoreSnapshot(db, async (scope) => {
      firestoreTransaction(scope).transaction.update(ref, { value: 99 })
    }),
  )
  assert.equal((await ref.get()).get('value'), 1)
  await assert.rejects(
    uow.run(async (scope) => {
      writeScope = scope
      const { transaction } = firestoreTransaction(scope)
      await transaction.getAll(ref, other)
      transaction.update(ref, { value: 2 })
      transaction.update(other, { value: 2 })
      throw new Error('reject whole attempt')
    }),
    /reject whole attempt/,
  )
  assert.notEqual(writeScope, readScope)
  assert.throws(() => firestoreTransaction(writeScope!), /交易範圍已結束/)
  assert.deepEqual(
    (await db.getAll(ref, other)).map((doc) => doc.get('value')),
    [1, 1],
  )
  const committed = await uow.run(async (scope) => {
    assert.notEqual(scope, writeScope)
    writeScope = scope
    const { transaction } = firestoreTransaction(scope)
    const [a, b] = await transaction.getAll(ref, other)
    transaction.update(ref, { value: a.get('value') + 1 })
    transaction.update(other, { value: b.get('value') + 1 })
    return 'committed'
  })
  assert.equal(committed, 'committed')
  assert.throws(() => firestoreTransaction(writeScope!), /交易範圍已結束/)
  assert.deepEqual(
    (await db.getAll(ref, other)).map((doc) => doc.get('value')),
    [2, 2],
  )
})

test('the SDK owns replay: distinct attempt scopes and one committed effect', async (t) => {
  const db = firestoreTest(t)
  const ref = db.doc('fixtures/replay')
  await ref.set({ count: 0 })
  // Concurrent writers must serialize. Do not assert how many native retries the emulator chooses.
  const attempts: TransactionScope[] = []
  const uow = firestoreUnitOfWork(db)
  await Promise.all(
    Array.from({ length: 4 }, () =>
      uow.run(async (scope) => {
        assert.ok(!attempts.includes(scope))
        attempts.push(scope)
        const { transaction } = firestoreTransaction(scope)
        const previous = await transaction.get(ref)
        transaction.update(ref, { count: previous.get('count') + 1 })
      }),
    ),
  )
  assert.equal((await ref.get()).get('count'), 4)
  assert.ok(attempts.length >= 4)
  for (const attempt of attempts)
    assert.throws(() => firestoreTransaction(attempt), /交易範圍已結束/)
})
