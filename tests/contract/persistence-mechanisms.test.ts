import { readToolValue } from '../../src/infrastructure/persistence/firestore/repository-record.server.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { stableTupleKey } from '../../src/infrastructure/persistence/firestore/stable-tuple-key.server.ts'

void test('stable tuple key preserves historical UTF-8 JSON SHA-256 encoding and ordering', () => {
  const fixtures: Array<[ReadonlyArray<string | number | null>, string]> = [
    [
      ['owner', 'repository', 'id'],
      'b5a6dce6811d61d6d477cf39e80bb919fc9cad19edd24315c7acf998c6a852a8',
    ],
    [['repo', '中文', 'a/b'], 'a5d63fde260333d3247ffea7a020f30239589b26c698da7fa26d742be1b9ebc3'],
    [
      ['namespace', 'user', null, 42],
      '1d5b6bb3c5e4dbadff410d6e5b3aa5c1823e52a41a62ec2458d33ad74966b57f',
    ],
    [['a:b', 'c'], '358764dfbc5efad2c64674a46b3583737a21e87b1dd69ec6232d898e9f81ec27'],
    [['a', 'b:c'], '86182bd4092aab21f1101cdd6ee595dc53aa8cd52fc53aa0040221eed96ba549'],
  ]
  for (const [parts, expected] of fixtures) assert.equal(stableTupleKey(parts), expected)
  assert.notEqual(stableTupleKey(['a/b', 'c']), stableTupleKey(['a', 'b/c']))
  assert.notEqual(stableTupleKey(['a', 'b']), stableTupleKey(['b', 'a']))
  assert.notEqual(stableTupleKey([1]), stableTupleKey(['1']))
  assert.notEqual(stableTupleKey([null]), stableTupleKey(['null']))
})

void test('群組工具定位區分缺件、來源不符與可讀值，原生紀錄不得混用', () => {
  const native = { ownerId: 'org', repositoryId: 'repo', id: 'tool', ownerGeneration: 3 }
  const source = { policyId: 'p', origin: 'message', id: 'm', version: 1 } as const
  const target = { ...native, source }
  const value = { id: 'tool', title: 'deliver' }
  const stored = { ...target, value }
  assert.equal(readToolValue(undefined, target), undefined)
  assert.equal(readToolValue(stored, target), value)
  assert.equal(readToolValue(stored, native), null)
  assert.equal(readToolValue({ ...native, value }, native), value)
  assert.equal(readToolValue({ ...native, value }, target), null)
  for (const invalid of [
    { ownerId: 'a' },
    { repositoryId: 'b' },
    { id: 'other' },
    { ownerGeneration: 2 },
    { value: { ...value, id: 'other' } },
    { source: null },
    { source: { ...source, origin: 'candidate' } },
    { source: { ...source, policyId: 'q' } },
    { source: { ...source, id: 'n' } },
    { source: { ...source, version: 2 } },
  ]) {
    assert.equal(readToolValue({ ...stored, ...invalid }, target), null)
  }
})
