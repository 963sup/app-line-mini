import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import {
  firestoreStars,
  popularRepositories,
  repositoryRows,
} from '../../../dependencies/repository/firestore/stars.server.ts'
import { readStars } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'

export async function readStarsForActor(
  actor: Principal,
  input: { subject: string; repositoryId?: string; profileId?: string },
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return readStars(
    input.repositoryId,
    firestoreStars(adminFirestore(), actor.subject, input.profileId).reader,
  )
}

function readPopularRepositoriesForActor(actor: Principal, input: { ownerId: string }) {
  return popularRepositories(adminFirestore(), actor.subject, input.ownerId)
}

function readRepositoryRowsForActor(actor: Principal, input: { ownerId: string }) {
  return repositoryRows(adminFirestore(), actor.subject, input.ownerId)
}

export async function readPopularRepositoryProjectionForActor(
  actor: Principal,
  input: { ownerId: string },
) {
  return {
    status: 'ok' as const,
    repositories: await readPopularRepositoriesForActor(actor, input),
  }
}

export async function readRepositoryRowsProjectionForActor(
  actor: Principal,
  input: { ownerId: string },
) {
  return { status: 'ok' as const, repositories: await readRepositoryRowsForActor(actor, input) }
}
