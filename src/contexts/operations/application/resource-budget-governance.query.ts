import type { BudgetStore } from '../ports/outbound/resource-budget-dependencies.out-port.ts'

/** Root existence is the issuer's explicit opt-in; no balance or private financial data is disclosed. */
export async function budgetGovernanceEnabled(enterpriseId: string, store: BudgetStore) {
  return (
    (await store.read({ enterpriseId, affiliationVersion: 0, ownerGeneration: 0 })) !== undefined
  )
}
