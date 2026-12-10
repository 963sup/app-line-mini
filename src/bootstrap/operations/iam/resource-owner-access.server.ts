/** @publicServerContract */
import { evaluateResourceOwnerAccess } from '../../../contexts/iam/contracts/application.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { readAccountOwnership } from '../account/collaboration.server.ts'

/** Resolves Account facts in the caller's snapshot when the decision guards a read transaction. */
export async function readResourceOwnerAccess(
  subject: string,
  ownerId: string,
  scope?: TransactionScope,
) {
  const facts =
    ownerId !== subject && ownerId.startsWith('organization:')
      ? await readAccountOwnership(ownerId, scope)
      : undefined
  return evaluateResourceOwnerAccess(subject, ownerId, facts)
}

/** Carries the observed Account version into the source command's transaction. */
export async function resolveResourceWriteOwner(subject: string, organizationId?: string) {
  if (organizationId === undefined) return { id: subject }
  if (!organizationId.startsWith('organization:')) return undefined
  const access = await readResourceOwnerAccess(subject, organizationId)
  return access?.canManage && access.ownerVersion !== null
    ? { id: access.ownerId, version: access.ownerVersion }
    : undefined
}
