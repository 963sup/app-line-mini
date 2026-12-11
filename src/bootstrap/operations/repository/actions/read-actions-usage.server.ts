import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { repositoryWorkflows } from '../../../../contexts/repository/contracts/index.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { countRecentActionRuns } from '../../../dependencies/repository/firestore/action-run.server.ts'

export function readActionsUsageForActor(
  actor: Principal,
  input: { subject: string; repositoryId: string },
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return countRecentActionRuns(
    adminFirestore(),
    actor.subject,
    input.repositoryId,
    repositoryWorkflows.map(({ id }) => id),
  )
}
