import assert from 'node:assert/strict'
import test from 'node:test'
import type { ReadContracts } from '../../application/ports/out/read-contracts.ts'
import { execute } from '../../application/queries/read-contracts.ts'

test('清單與明確指定的未知合約使用各自的查詢契約', async () => {
  const read: ReadContracts = {
    async traces() {
      throw new Error('未知合約不可讀取追溯')
    },
    async list() {
      return [{ id: 'contract', version: 1, title: 'Agreement', state: 'active' }]
    },
    async history(id) {
      assert.equal(id, 'missing')
      return []
    },
  }
  assert.deepEqual(await execute(undefined, read), { status: 'ok', contracts: await read.list() })
  assert.deepEqual(await execute('missing', read), { status: 'not-found' })
})
