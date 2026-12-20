import type { BudgetIdentity } from '../../../../../contracts/resource-persistence.api.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'

/** Stored tuple shared by budget document IDs, parentKey, rateKey and disbursement scopeKey. */
export const budgetKey = (target: BudgetIdentity) =>
  stableTupleKey([
    target.enterpriseId,
    target.organizationId ?? null,
    target.repositoryId ?? null,
    target.affiliationVersion,
    target.ownerGeneration,
  ])
