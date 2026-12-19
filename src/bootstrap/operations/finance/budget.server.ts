import type { Principal } from '../../../core/identity/principal.ts'
import { matchesRequiredSubject } from '../../../core/authorization/expected-subject.ts'
import { operateBudget } from '../../../contexts/operations/resource/contracts/application.ts'
import type { BudgetDependencies } from '../../../contexts/operations/resource/contracts/application.ts'
import type { BudgetInput } from '../../../contexts/operations/resource/contracts/operations/budget/budget.contract.ts'
import { budgetDependencies } from '../../dependencies/resource/financial.server.ts'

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
