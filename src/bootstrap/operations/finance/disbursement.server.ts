import type { Principal } from '../../../core/identity/principal.ts'
import { matchesRequiredSubject } from '../../../core/authorization/expected-subject.ts'
import {
  operateDisbursement,
  type DisbursementDependencies,
} from '../../../contexts/finance/contracts/application.ts'
import type { DisbursementInput } from '../../../contexts/finance/contracts/operations/disbursement/disbursement.contract.ts'
import { disbursementDependencies } from '../../dependencies/finance/disbursement.server.ts'

export function disbursementForActor(
  { subject }: Principal,
  input: DisbursementInput,
  deps?: DisbursementDependencies,
) {
  if (!matchesRequiredSubject(subject, input.expectedSubject))
    return Promise.resolve({ status: 'forbidden' } as const)
  return operateDisbursement(subject, input, deps ?? disbursementDependencies(), Date.now())
}
