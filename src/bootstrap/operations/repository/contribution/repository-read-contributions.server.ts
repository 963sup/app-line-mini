import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import {
  readContributionIssues,
  readContributions,
  readRepositoryContributors,
} from '../../../dependencies/repository/firestore/repository-contributions.server.ts'

export function contributionSummary(actor: Principal, input: { profileId: string; year?: number }) {
  return readContributions(adminFirestore(), actor.subject, input.profileId, input.year)
}
export function contributionDetails(
  actor: Principal,
  input: Parameters<typeof readContributionIssues>[2],
) {
  return readContributionIssues(adminFirestore(), actor.subject, input)
}

export function repositoryContributors(
  actor: Principal,
  input: Parameters<typeof readRepositoryContributors>[2],
) {
  return readRepositoryContributors(adminFirestore(), actor.subject, input)
}

export async function contributionSummaryForActor(
  actor: Principal,
  input: Parameters<typeof contributionSummary>[1],
) {
  return { status: 'ok' as const, ...(await contributionSummary(actor, input)) }
}

export async function contributionDetailsForActor(
  actor: Principal,
  input: Parameters<typeof contributionDetails>[1],
) {
  return { status: 'ok' as const, ...(await contributionDetails(actor, input)) }
}
