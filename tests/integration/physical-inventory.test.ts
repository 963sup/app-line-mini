import assert from 'node:assert/strict'
import test from 'node:test'
import {
  adminFirestore,
  firestoreTransaction,
  firestoreUnitOfWork,
} from '../../src/infrastructure/index.server.ts'
import { inventoryStore } from '../../src/infrastructure/persistence/resource/firestore/inventory.server.ts'
import { manageInventory } from '../../src/contexts/resource/contracts/application.ts'
import type { InventoryIntent } from '../../src/contexts/resource/contracts/index.ts'

void test('實體清冊批次入庫、並行重送、競爭、回滾、作用域及分頁', async () => {
  const db = adminFirestore()
  const scope = { kind: 'Repository', id: crypto.randomUUID() } as const
  const run = <T>(
    work: (s: ReturnType<typeof inventoryStore>) => Promise<T>,
    generation = 1,
    id: string = scope.id,
  ) =>
    firestoreUnitOfWork(db).run((ctx) =>
      work(inventoryStore(db, firestoreTransaction(ctx).transaction, { ...scope, id }, generation)),
    )
  const execute = (intent: InventoryIntent, allowed = true) =>
    run((s) => manageInventory(s, 'operator', allowed, intent, 100))
  const input = {
    requestId: 'receive',
    change: {
      action: 'receive',
      name: '安全帽',
      unit: '頂',
      quantity: 100,
      trackingMode: 'individual',
      to: {},
    },
  } as const
  const first = await execute(input)
  assert.equal(first.status, 'ok')
  assert.equal(new Set(first.ids).size, 100)
  assert.deepEqual(await execute(input), first)
  assert.equal((await execute(input, false)).status, 'forbidden')
  assert.equal(
    (await execute({ ...input, change: { ...input.change, quantity: 99 } })).status,
    'conflict',
  )
  const page = await run((s) => s.list())
  assert.equal(page.rows.length, 50)
  const second = await run((s) => s.list(page.next))
  assert.deepEqual(
    [...page.rows, ...second.rows].map((i) => i.id),
    [...first.ids].sort(),
  )
  assert.equal((await run((s) => s.list(), 2)).rows.length, 0)
  assert.equal((await run((s) => s.list(), 1, 'other-' + scope.id)).rows.length, 0)
  const itemId = first.ids[0]
  const issue = {
    itemId,
    expectedVersion: 1,
    requestId: 'issue',
    referenceId: 'job',
    change: { action: 'issue', from: {}, to: { custodianId: 'a' }, quantity: 1 },
  } as const
  await assert.rejects(
    run(async (s) => {
      assert.equal((await manageInventory(s, 'operator', true, issue, 101)).status, 'ok')
      throw new Error('rollback')
    }),
    /rollback/,
  )
  assert.equal((await run((s) => s.get(itemId)))?.version, 1)
  assert.equal((await run((s) => s.history(itemId))).length, 1)
  const pair = await Promise.all([execute(issue), execute(issue)])
  assert.equal(pair[0].status, 'ok')
  assert.deepEqual(pair[0], pair[1])
  const move = {
    ...issue,
    expectedVersion: 2,
    change: {
      action: 'transfer',
      from: { custodianId: 'a' },
      to: { custodianId: 'b' },
      quantity: 1,
    },
  } as const
  const results = await Promise.all(['x', 'y'].map((requestId) => execute({ ...move, requestId })))
  assert.deepEqual(results.map((x) => x.status).sort(), ['conflict', 'ok'])
  assert.equal((await run((s) => s.get(itemId)))?.balances[0].custodianId, 'b')
  const history = await run((s) => s.history(itemId))
  assert.deepEqual(
    history.map((h) => h.version),
    [3, 2, 1],
  )
  assert.equal(history[1].referenceId, 'job')
  assert.equal(history[2].change.action, 'receive')
  assert.equal(history[2].change.quantity, 1)
  assert.equal((await run((s) => s.history(itemId, 2))).length, 1)
})

void test('數量型物品部分領用後重送不重扣，退回後沿用原收據', async () => {
  const db = adminFirestore()
  const scope = { kind: 'Organization', id: crypto.randomUUID() } as const
  const run = <T>(work: (s: ReturnType<typeof inventoryStore>) => Promise<T>) =>
    firestoreUnitOfWork(db).run((ctx) =>
      work(inventoryStore(db, firestoreTransaction(ctx).transaction, scope, 1)),
    )
  const write = (intent: InventoryIntent) =>
    run((s) => manageInventory(s, 'keeper', true, intent, 100))
  const stock = { location: 'warehouse' }
  const held = { custodianId: 'user' }
  const created = await write({
    requestId: 'stock',
    change: {
      action: 'receive',
      trackingMode: 'quantity',
      quantity: 100,
      name: '手套',
      unit: '雙',
      to: stock,
    },
  })
  assert.equal(created.status, 'ok')
  const itemId = created.ids[0]
  const issue = {
    itemId,
    requestId: 'take',
    expectedVersion: 1,
    change: { action: 'issue', quantity: 20, from: stock, to: held },
  } as const
  const accepted = await write(issue)
  assert.equal(accepted.status, 'ok')
  assert.deepEqual(await write(issue), accepted)
  assert.deepEqual((await run((s) => s.get(itemId)))?.balances, [
    { ...stock, quantity: 80 },
    { ...held, quantity: 20 },
  ])
  assert.equal(
    (
      await write({
        ...issue,
        requestId: 'too-many',
        expectedVersion: 2,
        change: { ...issue.change, quantity: 81 },
      })
    ).status,
    'conflict',
  )
  assert.equal(
    (
      await write({
        itemId,
        requestId: 'back',
        expectedVersion: 2,
        change: { action: 'return', quantity: 20, from: held, to: stock },
      })
    ).status,
    'ok',
  )
  assert.deepEqual(await write(issue), accepted)
  assert.deepEqual((await run((s) => s.get(itemId)))?.balances, [{ ...stock, quantity: 100 }])
  assert.deepEqual(
    (await run((s) => s.history(itemId))).map((r) => r.change.action),
    ['return', 'issue', 'receive'],
  )
})
