import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreRepositoryScope } from '../access.server.ts'
import { firestoreRelations } from '../../../dependencies/repository/firestore/relations.server.ts'
import { manageIssueRelations } from '../../../../contexts/repository/contracts/application.ts'
import type { RelationIntent } from '../../../../contexts/repository/contracts/application.ts'

export async function manageIssueRelationsForActor(
  actor: Principal,
  intent: RelationIntent & { subject: string; repositoryId: string },
) {
  if (!matchesRequiredSubject(actor.subject, intent.subject))
    return { status: 'forbidden' } as const
  function access(id: string) {
    return firestoreRepositoryScope(actor.subject, id)
  }
  const [source, target, replacement] = await Promise.all([
    access(intent.repositoryId),
    access(intent.targetRepositoryId),
    intent.newParent && access(intent.newParent.repositoryId),
  ])
  if (
    !source ||
    !target ||
    (intent.targetOwnerId !== undefined && target.ownerId !== intent.targetOwnerId)
  )
    return { status: 'not-found' } as const
  if (intent.action === 'reparent') {
    if (
      !replacement ||
      (intent.newParent?.ownerId !== undefined && intent.newParent.ownerId !== replacement.ownerId)
    )
      return { status: 'not-found' } as const
    if (!replacement.triageRole) return { status: 'forbidden' } as const
  }
  return manageIssueRelations(
    intent,
    source.triageRole,
    target.triageRole,
    firestoreRelations(adminFirestore())(
      actor.subject,
      intent.repositoryId,
      source,
      target,
      replacement || undefined,
    ),
  )
}
