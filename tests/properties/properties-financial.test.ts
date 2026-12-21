import { expect, test } from 'vitest'
import {
  manageExpenseClaim,
  submitExpenseClaim,
} from '../../src/contexts/operations/application/resource-manage-expense-claim.command.ts'
import { summarizeApprovedClaims } from '../../src/contexts/operations/application/resource-summarize-approved-claims.query.ts'
import type { ExpenseClaim } from '../../src/contexts/operations/contracts/resource-public.api.ts'
import {
  matchesDisbursementIntent,
  planDisbursementReview,
} from '../../src/contexts/operations/domain/resource-financial-disbursement.entity.ts'
import { changeConsumption } from '../../src/contexts/operations/domain/resource-financial-budget.aggregate.ts'

test('expense replay preserves pinned evidence and only independently approved minor units enter the summary', async () => {
  const ref = { ownerId: 'organization:o', repositoryId: 'r', id: 'c' }
  const submit = {
    ...ref,
    action: 'submit',
    description: 'travel',
    amount: '12.34',
    currency: 'TWD',
    evidence: { fileId: 'f', revisionId: 'one' },
  } as const
  let record: ExpenseClaim | undefined
  let writes = 0
  const store = {
    read: () => Promise.resolve(record),
    save: (next: ExpenseClaim) => {
      record = next
      writes++
    },
  }
  const access = { subject: 'u', organizationMember: true, canManage: true, archived: false }
  const evidence = () => Promise.resolve(true)
  for (const amount of ['12.34', '12.34'])
    expect((await submitExpenseClaim({ ...submit, amount }, access, store, evidence)).status).toBe(
      'ok',
    )
  expect(writes).toBe(1)
  expect(
    (
      await submitExpenseClaim(
        { ...submit, evidence: { ...submit.evidence, revisionId: 'two' } },
        access,
        store,
        evidence,
      )
    ).status,
  ).toBe('conflict')
  const review = { ...ref, action: 'approve', version: 1 } as const
  const manager = { ...access, subject: 'manager' }
  expect((await manageExpenseClaim(review, access, store, evidence)).status).toBe('conflict')
  expect(
    (await manageExpenseClaim(review, manager, store, () => Promise.resolve(false))).status,
  ).toBe('invalid')
  expect(
    (await manageExpenseClaim(review, { ...manager, organizationMember: false }, store, evidence))
      .status,
  ).toBe('forbidden')
  expect(writes).toBe(1)
  expect((await manageExpenseClaim(review, manager, store, evidence)).status).toBe('ok')
  expect((await manageExpenseClaim(review, manager, store, evidence)).status).toBe('conflict')
  expect(writes).toBe(2)
  expect(await summarizeApprovedClaims([ref, ref], store.read)).toEqual([
    { currency: 'TWD', count: 1, minorUnits: '1234' },
  ])
  expect(await summarizeApprovedClaims([ref], () => Promise.resolve(undefined))).toEqual([])
})

test('only identical claims replay and the reviewer must be independent of both actors', () => {
  const claim = {
    id: 'c',
    kind: 'claim',
    enterpriseId: 'enterprise:e',
    affiliationVersion: 1,
    ownerGeneration: 1,
    amount: 7,
    submittedBy: 'a',
    beneficiaryId: 'b',
    state: 'pending',
    reason: 'work',
    evidence: { fileId: 'f', revisionId: 'v' },
    version: 1,
    submittedAt: 1,
  } as const
  expect(matchesDisbursementIntent({ ...claim, state: 'executed', version: 2 }, claim)).toBe(true)
  for (const change of [
    { submittedBy: 'other' },
    { beneficiaryId: 'other' },
    { amount: 8 },
    { reason: 'more' },
    { evidence: { fileId: 'other', revisionId: 'v' } },
    { evidence: { fileId: 'f', revisionId: 'other' } },
  ]) {
    expect(matchesDisbursementIntent(claim, { ...claim, ...change })).toBe(false)
  }
  for (const action of ['approve', 'reject'] as const) {
    for (const actor of ['a', 'b'])
      expect(planDisbursementReview(claim, actor, { action, version: 1 }, 2).status).toBe(
        'forbidden',
      )
    expect(planDisbursementReview(claim, 'manager', { action, version: 1 }, 2).status).toBe('ready')
  }
})

test('a full compensation restores available capacity without restoring a stale budget version', () => {
  for (const capacity of [1, 2, 100, Number.MAX_SAFE_INTEGER]) {
    for (const amount of [1, capacity]) {
      const budget = {
        enterpriseId: 'enterprise:e',
        affiliationVersion: 0,
        ownerGeneration: 0,
        capacity,
        allocated: 0,
        consumed: 0,
        version: 1,
      }
      const posted = changeConsumption(budget, amount)
      expect(posted).toEqual({ ...budget, consumed: amount, version: 2 })
      if (!posted) throw Error('missing grant')
      expect(changeConsumption(posted, -amount)).toEqual({ ...budget, version: 3 })
      expect(changeConsumption(posted, capacity)).toBeUndefined()
      expect(changeConsumption(budget, -amount)).toBeUndefined()
    }
  }
})
