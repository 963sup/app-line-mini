import assert from 'node:assert/strict'
import test from 'node:test'
import * as v from 'valibot'
import { extractWorkItems } from '../../../application/queries/information/extract-work-items.ts'
import {
  contract,
  workItems,
} from '../../../contracts/operations/file/extract-work-items.contract.ts'

const sources = ['a', 'b', 'c', 'd'].map((x) => ({
  fileId: x.repeat(64),
  revisionId: x.repeat(64),
}))
const pdf = new TextEncoder().encode('%PDF-1.7')
const items = [{ name: 'Rendering', unit: '', quantity: '2.50' }]

void test('Extraction requires one to three distinct immutable revisions and literal work fields', () => {
  const accepts = (batch: unknown) =>
    v.safeParse(contract.input, {
      subject: 'a',
      ownerId: 'a',
      repositoryId: crypto.randomUUID(),
      sources: batch,
    }).success
  for (const n of [1, 2, 3]) assert.ok(accepts(sources.slice(0, n)))
  for (const batch of [[], sources, [sources[0], sources[0]], [{ ...sources[0], revisionId: '' }]])
    assert.ok(!accepts(batch))
  assert.ok(accepts([sources[0], { ...sources[0], revisionId: sources[1].revisionId }]))
  assert.ok(v.safeParse(workItems, { items }).success)
  for (const name of [' ', 'one\ntwo'])
    assert.ok(!v.safeParse(workItems, { items: [{ ...items[0], name }] }).success)
  assert.ok(!v.safeParse(workItems, { items: [{ ...items[0], price: 20 }] }).success)
})

void test('Preflight prevents partial delivery and rechecks access before the next PDF', async () => {
  const batch = sources.slice(0, 3)
  let calls = 0
  const ports = {
    canWrite: () => Promise.resolve(true),
    read: () => Promise.resolve(pdf),
    recognize: () =>
      Promise.try(() => {
        calls++
        return { items }
      }),
  }
  for (const [bytes, status] of [
    [undefined, 'not-found'],
    [new Uint8Array(), 'invalid'],
  ] as const) {
    assert.equal(
      (
        await extractWorkItems(batch, {
          ...ports,
          read: (source) => Promise.resolve(source === batch[2] ? bytes : pdf),
        })
      ).status,
      status,
    )
  }
  assert.equal((await extractWorkItems(sources, ports)).status, 'invalid')
  assert.equal(calls, 0)
  assert.equal(
    (await extractWorkItems(batch, { ...ports, canWrite: () => Promise.try(() => calls === 0) }))
      .status,
    'forbidden',
  )
  assert.equal(calls, 1)
  const result = await extractWorkItems(batch, ports)
  assert.deepEqual(result, { status: 'ok', groups: batch.map((source) => ({ source, items })) })
  assert.equal(calls, 4)
})

void test('擷取批次在最後一次模型回應後再次驗證歸屬世代，移回原 Owner 仍拒絕', async () => {
  const { extractionWriter } =
    await import('../../../application/queries/information/extract-work-items.ts')
  let ownerGeneration = 1
  let reads = 0
  const result = await extractWorkItems(sources.slice(0, 1), {
    canWrite: extractionWriter('owner', () => {
      reads++
      return Promise.resolve({ ownerId: 'owner', ownerGeneration, canWrite: true, archived: false })
    }),
    read: () => Promise.resolve(pdf),
    recognize: () => {
      ownerGeneration = 3
      return Promise.resolve({ items })
    },
  })
  assert.deepEqual(result, { status: 'forbidden' })
  assert.equal(reads, 3)
})

void test('擷取交由 Adapter 映射技術錯誤，未配置映射時保留原例外', async () => {
  const outage = new Error('provider unavailable')
  const ports = {
    canWrite: () => Promise.resolve(true),
    read: () => Promise.resolve(pdf),
    recognize: () => Promise.reject(outage),
  }
  const batch = sources.slice(0, 1)
  await assert.rejects(extractWorkItems(batch, ports), outage)
  assert.deepEqual(
    await extractWorkItems(batch, {
      ...ports,
      failure: (error) => {
        assert.equal(error, outage)
        return { status: 'provider-unavailable', sourceIndex: 0 } as const
      },
    }),
    { status: 'provider-unavailable', sourceIndex: 0 },
  )
})
