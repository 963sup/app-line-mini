import type { Principal } from '../../../core/identity/identity-principal.core.ts'
import { matchesRequiredSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'
import {
  operateDisbursement,
  receiveCheckout,
} from '../../../contexts/operations/contracts/resource-application.api.ts'
import type { DisbursementDependencies } from '../../../contexts/operations/contracts/resource-application.api.ts'
import type { DisbursementInput } from '../../../contexts/operations/contracts/resource-disbursement-disbursement.contract.ts'
import { disbursementDependencies } from '../../dependencies/resource/resource-financial.server.ts'

export function disbursementForActor(
  { subject }: Principal,
  input: DisbursementInput,
  deps?: DisbursementDependencies,
) {
  if (!matchesRequiredSubject(subject, input.expectedSubject))
    return Promise.resolve({ status: 'forbidden' } as const)
  return operateDisbursement(subject, input, deps ?? disbursementDependencies(), Date.now())
}

/** Use the delivery scope so acknowledgment and creation cannot diverge. */
export function receiveRepositoryCheckout(
  scope: Parameters<typeof receiveCheckout>[0],
  event: Parameters<typeof receiveCheckout>[1],
) {
  return receiveCheckout(scope, event, disbursementDependencies())
}
