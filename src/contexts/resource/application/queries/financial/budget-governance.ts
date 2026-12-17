import type { BudgetStore } from '../../ports/out/financial/budget-dependencies.ts'

/** Root existence is the issuer's explicit opt-in; no balance or private financial data is disclosed. */
export async function budgetGovernanceEnabled(enterpriseId: string, store: BudgetStore) {
  return (
    (await store.read({ enterpriseId, affiliationVersion: 0, ownerGeneration: 0 })) !== undefined
  )
}
