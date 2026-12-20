import { matchesRequiredSubject } from '../../../../core/authorization/authorization-expected-subject.core.ts'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { readActionsUsage } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreActionRunCount } from '../../../dependencies/repository/firestore/repository-action-run.server.ts'

export function readActionsUsageForActor(
  actor: Principal,
  input: { subject: string; repositoryId: string },
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return readActionsUsage(
    actor.subject,
    input.repositoryId,
    firestoreActionRunCount(adminFirestore()),
    Date.now(),
  )
}
