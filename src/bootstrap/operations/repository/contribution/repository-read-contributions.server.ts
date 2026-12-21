import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import {
  readContributionIssues,
  readContributions,
  readRepositoryContributors,
} from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-contributions.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository-main.server.ts'
import { readActiveWatchSubjects } from '../../../../contexts/communication/adapters/outbound/persistence/notification/firestore/notification-subscription.server.ts'

export function repositoryContributors(
  actor: Principal,
  input: Parameters<typeof readRepositoryContributors>[4],
) {
  return readRepositoryContributors(
    firestoreRepositories,
    readActiveWatchSubjects,
    adminFirestore(),
    actor.subject,
    input,
  )
}

export async function contributionSummaryForActor(
  actor: Principal,
  input: { profileId: string; year?: number },
) {
  return {
    status: 'ok' as const,
    ...(await readContributions(
      firestoreRepositories,
      adminFirestore(),
      actor.subject,
      input.profileId,
      input.year,
    )),
  }
}

export async function contributionDetailsForActor(
  actor: Principal,
  input: Parameters<typeof readContributionIssues>[3],
) {
  return {
    status: 'ok' as const,
    ...(await readContributionIssues(
      firestoreRepositories,
      adminFirestore(),
      actor.subject,
      input,
    )),
  }
}
