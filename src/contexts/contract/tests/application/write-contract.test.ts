import assert from 'node:assert/strict'
import { firestoreTest } from '../../../../../tests/support/firestore.ts'
import test from 'node:test'
import { firestoreRepositories } from '../../../repository/composition/persistence.server.ts'
import { firestoreContracts } from '../../adapters/out/firestore-contract.server.ts'
import { execute } from '../../application/commands/write-contract.ts'
import type { ContractIntent } from '../../domain/contract.ts'

test('正式登錄固定證據版本，並保護 Repository 邊界與重送一致性', async (t) => {
  const db = firestoreTest(t)
  await db.doc('users/owner').set({ displayName: 'owner' })
  const repositories = firestoreRepositories(db)
  await repositories.create({ id: 'repo', name: 'Contracts', owner: { id: 'owner', kind: 'User' } })
  await repositories.create({ id: 'other', name: 'Other', owner: { id: 'owner', kind: 'User' } })
  await Promise.all([
    db.doc('documentRevisions/r1').set({ repositoryId: 'repo', documentId: 'doc', version: 1, title: 'Signed', body: 'Original' }),
    db.doc('documentRevisions/foreign').set({ repositoryId: 'other', documentId: 'other-doc', version: 1, title: 'Other', body: 'Unrelated' }),
  ])
  const write = firestoreContracts(db).writer({
    repositoryId: 'repo',
    ownerId: 'owner',
    subject: 'owner',
    ownerVersion: null,
  })
  const input: ContractIntent = {
    requestId: 'register',
    title: 'Agreement',
    parties: ['A', 'B'],
    terms: 'Signed terms',
    items: [
      {
        name: 'Delivery',
        quantity: '1',
        unit: 'unit',
        priceMinor: 100,
        currency: 'USD',
        delivery: 'Deliver',
        acceptance: 'Inspect',
      },
    ],
    evidence: { documentId: 'doc', revisionId: 'r1' },
  }
  assert.deepEqual(await execute({ ...input, items: [] }, true, write), { status: 'invalid' })
  assert.deepEqual(await execute(input, false, write), { status: 'forbidden' })
  assert.deepEqual(await execute({ ...input, parties: ['A', 'A'] }, true, write), {
    status: 'invalid',
  })
  assert.deepEqual(
    await execute(
      { ...input, evidence: { documentId: 'other-doc', revisionId: 'foreign' } },
      true,
      write,
    ),
    { status: 'invalid-evidence' },
  )
  for (const patch of [
    { quantity: '0.000000' },
    { quantity: '1e3' },
    { priceMinor: -1 },
    { priceMinor: 1.5 },
    { currency: 'US' },
    { acceptance: ' ' },
  ]) {
    const item = { ...input.items[0]!, ...patch }
    assert.deepEqual(await execute({ ...input, items: [input.items[0]!, item] }, true, write), {
      status: 'invalid',
    })
  }
  assert.deepEqual(await firestoreContracts(db).reader('repo', 'owner').list(), [])
  const [first, retry] = await Promise.all([
    execute(input, true, write),
    execute(input, true, write),
  ])
  assert.equal(first.status, 'ok')
  assert.deepEqual(retry, first)
  assert.deepEqual(await execute({ ...input, title: 'Changed' }, true, write), {
    status: 'conflict',
  })
  await db.doc('documentRevisions/r2').set({ repositoryId: 'repo', documentId: 'doc', version: 2, title: 'Signed', body: 'Revised' })
  const read = firestoreContracts(db).reader('repo', 'owner')
  const history = await read.history(first.contractId)
  assert.equal(history.length, 1)
  assert.equal(history[0]?.baseline.state, 'active')
  assert.deepEqual(history[0]?.baseline.evidence, [input.evidence])
  assert.equal(history[0]?.baseline.items[0]?.name, input.items[0]?.name)
  assert.deepEqual(await firestoreContracts(db).reader('repo', 'outsider').history(first.contractId), [])
  await repositories.setArchived('owner', 'repo', true)
  assert.deepEqual(await execute(input, true, write), first)
  assert.deepEqual(await execute({ ...input, requestId: 'new' }, true, write), {
    status: 'conflict',
  })
  assert.equal((await read.list()).length, 1)
})
