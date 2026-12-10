import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { readAccountGovernance } from '../../../dependencies/account/firestore/governance.server.ts'
export function readGovernanceForActor(
  actor: { subject: string },
  input: { subject: string; accountId: string },
) {
  if (actor.subject !== input.subject) return { status: 'forbidden' } as const
  return readAccountGovernance(adminFirestore(), actor.subject, input.accountId)
}
