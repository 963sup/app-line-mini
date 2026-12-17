import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../support/firestore.ts'
import { readSnapshots } from '../../src/infrastructure/integrations/firebase-admin/firestore/query-documents.server.ts'
import type { TransactionScope } from '../../src/core/transaction/scope.ts'
import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
  runFirestoreTransaction,
} from '../../src/infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import {
  firestoreTransaction,
  withFirestoreTransactionScope,
} from '../../src/infrastructure/integrations/firebase-admin/firestore/transaction-scope.server.ts'

void test('native read/write modes, scope lifetime and rollback preserve provider guarantees', async (t) => {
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
    readFirestoreSnapshot(db, (scope) =>
      Promise.try(() => {
        firestoreTransaction(scope).transaction.update(ref, { value: 99 })
      }),
    ),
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
    const [a, b] = await readSnapshots(transaction, [ref, other])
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

void test('the SDK owns replay: distinct attempt scopes and one committed effect', async (t) => {
  const db = firestoreTest(t)
  const ref = db.doc('fixtures/replay')
  await ref.set({ count: 0 })
  // Concurrent writers must serialize. Do not assert how many native retries the emulator chooses.
  const attempts: Array<TransactionScope> = []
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

void test('native adapter executor shares one expiring scope across cooperating source adapters and SDK replay', async (t) => {
  const db = firestoreTest(t)
  const other = firestoreTest(t)
  const ref = db.doc('fixtures/scope')
  await ref.set({ count: 0 })
  const scopes: Array<TransactionScope> = []
  const native: Array<unknown> = []
  const result = await runFirestoreTransaction(
    db,
    async (tx, scope) => {
      for (const previous of scopes)
        assert.throws(() => firestoreTransaction(previous), /交易範圍已結束/)
      scopes.push(scope)
      native.push(tx)
      assert.deepEqual(firestoreTransaction(scope), { db, transaction: tx })
      const nested = await Promise.all(
        [1, 2].map(() =>
          withFirestoreTransactionScope(db, tx, async (joined) => {
            assert.equal(joined, scope)
            return (await firestoreTransaction(joined).transaction.get(ref)).get('count')
          }),
        ),
      )
      assert.deepEqual(nested, [0, 0])
      await assert.rejects(
        withFirestoreTransactionScope(other, tx, () => assert.fail('wrong database')),
        /資料庫不一致/,
      )
      tx.update(ref, { count: nested[0] + 1 })
      if (scopes.length === 1) throw Object.assign(Error('injected native retry'), { code: 10 })
      return 'committed'
    },
    { maxAttempts: 2 },
  )
  assert.equal(result, 'committed')
  assert.equal(scopes.length, 2)
  assert.notEqual(scopes[0], scopes[1])
  // The locked SDK reuses the native transaction instance on retry; scope must still differ.
  assert.equal(native[0], native[1])
  for (const scope of scopes) assert.throws(() => firestoreTransaction(scope), /交易範圍已結束/)
  assert.equal((await ref.get()).get('count'), 1)
})

void test('native adapter executor preserves pinned readTime and separates current authorization snapshots', async (t) => {
  const db = firestoreTest(t)
  const ref = db.doc('fixtures/pinned')
  await ref.set({ value: 1 })
  const first = await ref.get()
  await ref.set({ value: 2 })
  const historical = await runFirestoreTransaction(db, (tx) => tx.get(ref), {
    readOnly: true,
    readTime: first.readTime,
  })
  const current = await readFirestoreSnapshot(db, (scope) =>
    firestoreTransaction(scope).transaction.get(ref),
  )
  assert.equal(historical.get('value'), 1)
  assert.equal(current.get('value'), 2)
  await assert.rejects(
    runFirestoreTransaction(
      db,
      (tx) =>
        Promise.try(() => {
          tx.update(ref, { value: 3 })
        }),
      { readOnly: true },
    ),
  )
  assert.equal((await ref.get()).get('value'), 2)
})

void test('batch snapshots preserve duplicate positions, missing documents and field masks', async (t) => {
  const db = firestoreTest(t)
  const existing = db.doc('fixtures/existing')
  const missing = db.doc('fixtures/missing')
  await existing.set({ value: 1, other: 2 })
  const [first, absent, repeated] = await readSnapshots(db, [existing, missing, existing], {
    fieldMask: ['value'],
  })
  assert.deepEqual(first.data(), { value: 1 })
  assert.equal(absent.exists, false)
  assert.equal(absent.ref.path, missing.path)
  assert.deepEqual(repeated.data(), first.data())
})
