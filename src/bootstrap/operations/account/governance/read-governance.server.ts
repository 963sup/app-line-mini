import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { readAccountGovernance } from '../../../dependencies/account/firestore/governance.server.ts'

export function readGovernanceForActor(
  actor: Principal,
  input: { subject: string; accountId: string },
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return readAccountGovernance(adminFirestore(), actor.subject, input.accountId)
}
