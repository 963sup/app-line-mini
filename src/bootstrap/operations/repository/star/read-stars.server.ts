import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import {
  firestoreStars,
  popularRepositories,
  repositoryRows,
} from '../../../dependencies/repository/firestore/stars.server.ts'
import { readStars } from '../../../../contexts/repository/contracts/application.ts'
export async function readStarsForActor(
  actor: { subject: string },
  input: { subject: string; repositoryId?: string; profileId?: string },
) {
  if (actor.subject !== input.subject) return { status: 'forbidden' } as const
  return readStars(
    input.repositoryId,
    firestoreStars(adminFirestore(), actor.subject, input.profileId).reader,
  )
}

export function readPopularRepositoriesForActor(
  actor: { subject: string },
  input: { ownerId: string },
) {
  return popularRepositories(adminFirestore(), actor.subject, input.ownerId)
}

export function readRepositoryRowsForActor(actor: { subject: string }, input: { ownerId: string }) {
  return repositoryRows(adminFirestore(), actor.subject, input.ownerId)
}
