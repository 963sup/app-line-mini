import assert from 'node:assert/strict'
import test from 'node:test'
import type { ReadContracts } from '../../../application/ports/out/contract/read-contracts.ts'
import { readContracts } from '../../../application/queries/contract/read-contracts.ts'

test('清單與明確指定的未知合約使用各自的查詢契約', async () => {
  const read: ReadContracts = {
    async list() {
      return [{ id: 'contract', version: 1, title: 'Agreement', state: 'active' }]
    },
    async detail(id) {
      assert.equal(id, 'missing')
      return undefined
    },
  }
  assert.deepEqual(await readContracts(undefined, read), {
    status: 'ok',
    contracts: await read.list(),
  })
  assert.deepEqual(await readContracts('missing', read), { status: 'not-found' })
  assert.deepEqual(await readContracts(undefined, { ...read, list: async () => [] }), {
    status: 'ok',
    contracts: [],
  })
  assert.deepEqual(await readContracts(undefined, { ...read, list: async () => undefined }), {
    status: 'not-found',
  })
})
