import assert from 'node:assert/strict'
import test from 'node:test'
import { writeContract } from '../../src/contexts/contract/application/commands/contract/write-contract.ts'
import { registrationFingerprint } from '../../src/contexts/contract/domain/contract/contract.ts'
import { type Baseline } from '../../src/contexts/contract/domain/contract/baseline.ts'
import type { ContractWriter } from '../../src/contexts/contract/application/ports/out/contract/write-contract.ts'

test('確認注入時追加版本，保留原條款與標的；重送、過期版本及撤權不會新增版本', async () => {
  const item = {
    name: '設備',
    quantity: '1',
    unit: '台',
    priceMinor: 100,
    currency: 'TWD',
    delivery: '交付',
    acceptance: '驗收',
  }
  const evidence = { fileId: 'document', revisionId: 'revision' }
  const original: Baseline = {
    title: '原合約',
    parties: ['甲', '乙'],
    terms: '原條款',
    state: 'active',
    evidence: [evidence],
    items: [{ ...item, id: 'existing' }],
  }
  const intent = {
    contractId: 'target',
    expectedVersion: 1,
    items: [item],
    evidence,
    requestId: 'request',
  }
  let saved: Baseline | undefined
  let replay = false
  const writer: ContractWriter = (_, work) =>
    work({
      id: 'receipt',
      current: async () => ({ version: 1, baseline: original }),
      prior: async () =>
        replay
          ? { version: 2, contractId: 'target', fingerprint: registrationFingerprint(intent) }
          : undefined,
      evidenceExists: async () => true,
      append: async (id, version, baseline) => {
        assert.equal(id, 'target')
        assert.equal(version, 2)
        assert.equal(saved, undefined)
        saved = baseline
        return true
      },
    })
  assert.equal((await writeContract(intent, false, writer)).status, 'forbidden')
  assert.equal(
    (await writeContract({ ...intent, expectedVersion: 2 }, true, writer)).status,
    'conflict',
  )
  assert.equal((await writeContract(intent, true, writer)).status, 'ok')
  assert.deepEqual(saved, { ...original, items: [...original.items, { ...item, id: 'receipt/1' }] })
  replay = true
  assert.equal((await writeContract(intent, true, writer)).status, 'ok')
})
