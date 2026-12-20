import type { Principal } from '../../../core/identity/identity-principal.core.ts'
import { matchesRequiredSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'
import { operateBudget } from '../../../contexts/operations/contracts/resource-application.api.ts'
import type { BudgetDependencies } from '../../../contexts/operations/contracts/resource-application.api.ts'
import type { BudgetInput } from '../../../contexts/operations/contracts/resource-budget-budget.contract.ts'
import { budgetDependencies } from '../../dependencies/resource/resource-financial.server.ts'

/** Match the actual actor before handing the intent to the source use case. */
export function budgetForActor(
  { subject }: Principal,
  input: BudgetInput,
  dependencies?: BudgetDependencies,
) {
  if (!matchesRequiredSubject(subject, input.expectedSubject))
    return Promise.resolve({ status: 'forbidden' } as const)
  return operateBudget(subject, input, dependencies ?? budgetDependencies(), Date.now())
}
