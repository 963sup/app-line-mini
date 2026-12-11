import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreStars } from '../../../dependencies/repository/firestore/stars.server.ts'
import { setStar } from '../../../../contexts/repository/contracts/application.ts'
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
  const ok = await firestoreStars(adminFirestore(), actor.subject).updateList(
    input.name,
    input.repositoryId,
    input.included,
  )
  return ok ? ({ status: 'ok' } as const) : ({ status: 'not-found' } as const)
}
export async function readStarListsForActor(actor: Principal, input: { subject: string }) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return {
    status: 'ok',
    names: await firestoreStars(adminFirestore(), actor.subject).lists(),
  } as const
}
