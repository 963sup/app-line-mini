import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreRepositoryScope } from './access.server.ts'
import { firestoreRelations } from '../adapters/out/firestore-relations.server.ts'
import { execute } from '../application/commands/manage-issue-relations.ts'
import type { RelationIntent } from '../application/ports/out/manage-issue-relations.ts'

export async function perform(
  actor: { subject: string },
  intent: RelationIntent & { subject: string; repositoryId: string },
) {
  if (actor.subject !== intent.subject) return { status: 'forbidden' } as const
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
    if (!replacement.canManage) return { status: 'forbidden' } as const
  }
  return execute(
    intent,
    source.canManage,
    target.canManage,
    firestoreRelations(identityFirestore())(actor.subject, intent.repositoryId, source, target, replacement || undefined),
  )
}
