/** @publicServerContract */
import {
  readResourceOwnerAccess as readAccess,
  resolveResourceWriteOwner as writeOwner,
} from '../../../contexts/governance/contracts/organization-application.api.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { readAccountOwnership } from '../account/account-collaboration.server.ts'

/** Resolves Account facts in the caller's snapshot when the decision guards a read transaction. */
export async function readResourceOwnerAccess(
  subject: string,
  ownerId: string,
  scope?: TransactionScope,
) {
  return readAccess(subject, ownerId, (id) => readAccountOwnership(id, scope))
}

/** Supply the Account reader to the IAM write check. */
export function resolveResourceWriteOwner(subject: string, organizationId?: string) {
  return writeOwner(subject, organizationId, readAccountOwnership)
}
