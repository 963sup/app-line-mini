import { matchesRequiredSubject } from '../../../../core/authorization/authorization-expected-subject.core.ts'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreStars } from '../../../dependencies/repository/firestore/repository-stars.server.ts'
import {
  setStar,
  updateStarList,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'

export async function setStarForActor(
  actor: Principal,
  input: { subject: string; repositoryId: string; starred: boolean },
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return setStar(
    input.repositoryId,
    input.starred,
    firestoreStars(adminFirestore(), actor.subject).set,
  )
}

export async function updateStarListForActor(
  actor: Principal,
  input: { subject: string; name: string; repositoryId?: string; included?: boolean },
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return updateStarList(input, firestoreStars(adminFirestore(), actor.subject).updateList)
}
export async function readStarListsForActor(actor: Principal, input: { subject: string }) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return {
    status: 'ok',
    names: await firestoreStars(adminFirestore(), actor.subject).lists(),
  } as const
}
