import { matchesRequiredSubject } from '../../../../core/authorization/authorization-expected-subject.core.ts'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { readAccountGovernance } from '../../../dependencies/account/firestore/account-governance.server.ts'

export function readGovernanceForActor(
  actor: Principal,
  input: { subject: string; accountId: string },
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return readAccountGovernance(adminFirestore(), actor.subject, input.accountId)
}
