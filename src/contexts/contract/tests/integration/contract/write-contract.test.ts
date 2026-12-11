import assert from 'node:assert/strict'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import test from 'node:test'
import { firestoreContracts } from '../../../../../bootstrap/dependencies/contract/firestore/contract.server.ts'
import { writeContract } from '../../../application/commands/contract/write-contract.ts'
import type { ContractIntent } from '../../../domain/contract/contract.ts'

test('正式登錄固定證據版本，並保護 Repository 邊界與重送一致性', async (t) => {
  const db = firestoreTest(t)
  await db.doc('users/owner').set({ displayName: 'owner' })
  await Promise.all([
    db
      .doc('repositories/repo')
      .set({ ownerId: 'owner', name: 'Contracts', nameKey: 'contracts', archived: false }),
    db
      .doc('repositories/other')
      .set({ ownerId: 'owner', name: 'Other', nameKey: 'other', archived: false }),
  ])
  await Promise.all([
    db.doc('fileRevisions/r1').set({
      repositoryId: 'repo',
      fileId: 'doc',
      version: 1,
      title: 'Signed',
      body: 'Original',
    }),
    db.doc('fileRevisions/foreign').set({
      repositoryId: 'other',
      fileId: 'other-doc',
      version: 1,
      title: 'Other',
      body: 'Unrelated',
    }),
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
    evidence: { fileId: 'doc', revisionId: 'r1' },
  }
  assert.deepEqual(await writeContract({ ...input, items: [] }, true, write), { status: 'invalid' })
  assert.deepEqual(await writeContract(input, false, write), { status: 'forbidden' })
  assert.deepEqual(await writeContract({ ...input, parties: ['A', 'A'] }, true, write), {
    status: 'invalid',
  })
  assert.deepEqual(
    await writeContract(
      { ...input, evidence: { fileId: 'other-doc', revisionId: 'foreign' } },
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
    { delivery: 'x'.repeat(513) },
    { acceptance: 'x'.repeat(513) },
    { name: ' ' },
  ]) {
    const item = { ...input.items[0]!, ...patch }
    assert.deepEqual(
      await writeContract({ ...input, items: [input.items[0]!, item] }, true, write),
      {
        status: 'invalid',
      },
    )
  }
  assert.deepEqual(await firestoreContracts(db).reader('repo', 'owner').list(), [])
  const [first, retry] = await Promise.all([
    writeContract(input, true, write),
    writeContract(input, true, write),
  ])
  assert.equal(first.status, 'ok')
  assert.deepEqual(retry, first)
  assert.deepEqual(await writeContract({ ...input, title: 'Changed' }, true, write), {
    status: 'conflict',
  })
  await db
    .doc('fileRevisions/r2')
    .set({ repositoryId: 'repo', fileId: 'doc', version: 2, title: 'Signed', body: 'Revised' })
  const read = firestoreContracts(db).reader('repo', 'owner')
  const detail = await read.detail(first.contractId)
  assert.ok(detail)
  const { history } = detail
  assert.equal(history.length, 1)
  assert.equal(history[0]?.baseline.state, 'active')
  assert.deepEqual(history[0]?.baseline.evidence, [input.evidence])
  assert.equal(history[0]?.baseline.items[0]?.name, input.items[0]?.name)
  assert.equal(
    await firestoreContracts(db).reader('repo', 'outsider').detail(first.contractId),
    undefined,
  )
  const revision = {
    requestId: 'amend',
    contractId: first.contractId,
    expectedVersion: 1,
    evidence: { fileId: 'doc', revisionId: 'r2' },
  }
  for (const items of [[], [{ ...input.items[0]!, priceMinor: -1 }]]) {
    assert.deepEqual(await writeContract({ ...revision, items }, true, write), {
      status: 'invalid',
    })
    assert.deepEqual(await read.detail(first.contractId), detail)
  }
  const optionalConditions = { ...input.items[0]!, delivery: '', acceptance: '' }
  const competing = [
    { ...revision, items: [optionalConditions] },
    {
      ...revision,
      requestId: 'competing-amend',
      items: [{ ...optionalConditions, name: 'Other delivery' }],
    },
  ]
  const results = await Promise.all(competing.map((intent) => writeContract(intent, true, write)))
  assert.deepEqual(results.map(({ status }) => status).sort(), ['conflict', 'ok'])
  const winner = results.findIndex(({ status }) => status === 'ok')
  assert.deepEqual(await writeContract(competing[winner]!, true, write), results[winner])
  const revised = await read.detail(first.contractId)
  assert.deepEqual(
    revised?.history.map(({ version }) => version),
    [2, 1],
  )
  assert.deepEqual(revised?.history[1], history[0])
  assert.deepEqual(revised?.history[0]?.baseline.evidence, [input.evidence, revision.evidence])
  assert.equal(revised?.history[0]?.baseline.items[1]?.name, competing[winner]?.items[0]?.name)
  assert.equal(revised?.history[0]?.baseline.items[1]?.delivery, '')
  assert.equal(revised?.history[0]?.baseline.items[1]?.acceptance, '')
  assert.equal(revised?.history[0]?.baseline.items[0]?.delivery, 'Deliver')
  assert.equal(revised?.history[0]?.baseline.items[0]?.acceptance, 'Inspect')
  // A new baseline can omit both conditions; it still pins evidence and supports exact replay.
  const without = { ...input, requestId: 'without-conditions', items: [optionalConditions] }
  const savedWithout = await writeContract(without, true, write)
  assert.equal(savedWithout.status, 'ok')
  assert.deepEqual(await writeContract(without, true, write), savedWithout)
  assert.deepEqual(await writeContract({ ...without, items: input.items }, true, write), {
    status: 'conflict',
  })
  const missingDetail = await read.detail(savedWithout.contractId)
  assert.equal(missingDetail?.history[0]?.baseline.items[0]?.delivery, '')
  assert.equal(missingDetail?.history[0]?.baseline.items[0]?.acceptance, '')
  assert.deepEqual(missingDetail?.history[0]?.baseline.evidence, [input.evidence])
  await db.doc('repositories/repo').update({ archived: true })
  assert.deepEqual(await writeContract(input, true, write), first)
  assert.deepEqual(await writeContract({ ...input, requestId: 'new' }, true, write), {
    status: 'conflict',
  })
  assert.equal((await read.list())?.length, 2)
})
