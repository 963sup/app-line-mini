import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { readActionsUsage } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreActionRunCount } from '../../../dependencies/repository/firestore/action-run.server.ts'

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
