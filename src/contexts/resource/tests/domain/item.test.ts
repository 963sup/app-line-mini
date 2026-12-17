import assert from 'node:assert/strict'
import test from 'node:test'
import { changeItem, receiveItems } from '../../domain/physical/record.ts'
import { quantity, validItem } from '../../domain/physical/item.ts'
import type { Item } from '../../domain/physical/item.ts'

const scope = { kind: 'Repository', id: 'r' } as const
const warehouse = { location: 'stock' }
const a = { custodianId: 'a' },
  b = { custodianId: 'b' }
const input = {
  action: 'receive',
  name: '手套',
  unit: '雙',
  trackingMode: 'quantity',
  quantity: 100,
  to: warehouse,
} as const
void test('部分領用、移交、歸還合併同位置餘額，耗用及盤點不產生負量', () => {
  const initial = receiveItems(scope, input, ['g'])![0]
  const issued = changeItem(initial, { action: 'issue', from: warehouse, to: a, quantity: 20 })!
  const moved = changeItem(issued, { action: 'transfer', from: a, to: b, quantity: 10 })!
  const returned = changeItem(moved, { action: 'return', from: b, to: warehouse, quantity: 10 })!
  assert.deepEqual(returned.balances, [
    { ...a, quantity: 10 },
    { ...warehouse, quantity: 90 },
  ])
  for (const item of [initial, issued, moved, returned]) assert.equal(quantity(item), 100)
  const consumed = changeItem(returned, { action: 'consume', from: a, quantity: 10 })!
  assert.equal(quantity(consumed), 90)
  assert.equal(changeItem(consumed, { action: 'consume', from: a, quantity: 1 }), undefined)
  assert.equal(changeItem(consumed, { action: 'adjust', from: warehouse, quantity: -1 }), undefined)
  assert.equal(
    quantity(changeItem(consumed, { action: 'adjust', from: warehouse, quantity: 85 })!),
    85,
  )
  assert.equal(
    changeItem(initial, { action: 'issue', from: warehouse, to: a, quantity: 0.5 }),
    undefined,
  )
})
void test('個體固定一件，停用與報廢阻止領用，報廢不可啟用', () => {
  const receipt = {
    ...input,
    name: '電腦',
    unit: '台',
    trackingMode: 'individual',
    quantity: 1,
  } as const
  const pc = receiveItems(scope, receipt, ['pc'])![0]
  assert.equal(changeItem(pc, { action: 'consume', from: warehouse, quantity: 1 }), undefined)
  const disabled = changeItem(pc, { action: 'disable' })!
  const retired = changeItem(disabled, { action: 'retire' })!
  for (const item of [disabled, retired]) {
    assert.equal(
      changeItem(item, { action: 'issue', from: warehouse, to: a, quantity: 1 }),
      undefined,
    )
    assert.equal(quantity(item), 1)
  }
  assert.equal(changeItem(disabled, { action: 'enable' })?.status, 'active')
  assert.equal(changeItem(retired, { action: 'enable' }), undefined)
  assert.equal(
    receiveItems(scope, { ...receipt, quantity: 2, identifier: 'SN' }, ['1', '2']),
    undefined,
  )
})

void test('個體入庫批次上限由純模型保證，數量型仍可超過 100 單位', () => {
  const ids = Array.from({ length: 101 }, (_, i) => 'item-' + i)
  const receipt = { ...input, trackingMode: 'individual' as const, quantity: 101 }
  assert.equal(receiveItems(scope, receipt, ids), undefined)
  assert.equal(receiveItems(scope, { ...receipt, quantity: 100 }, ids.slice(0, 100))?.length, 100)
  assert.equal(quantity(receiveItems(scope, { ...input, quantity: 101 }, ['batch'])![0]), 101)
})

void test('未知追蹤方式與生命週期不能通過 Resource 純模型或入庫', () => {
  const item = receiveItems(scope, input, ['batch'])![0]
  assert.equal(validItem({ ...item, trackingMode: 'unknown' as Item['trackingMode'] }), false)
  assert.equal(validItem({ ...item, status: 'unknown' as Item['status'] }), false)
  assert.equal(
    receiveItems(scope, { ...input, trackingMode: 'unknown' as Item['trackingMode'] }, ['batch']),
    undefined,
  )
})

void test('具備合法移交欄位但未獲接納的異動不得改變存量或保管人', () => {
  const item = receiveItems(scope, input, ['batch'])![0]
  const move = { from: warehouse, to: a, quantity: 1 }
  assert.ok(changeItem(item, { ...move, action: 'issue' }))
  for (const action of ['unknown', 'toString', 'receive']) {
    assert.equal(changeItem(item, { ...move, action: action as 'issue' }), undefined)
  }
  assert.deepEqual(item.balances, [{ ...warehouse, quantity: 100 }])
})
