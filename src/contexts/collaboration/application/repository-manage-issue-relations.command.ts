import { matchesRequiredSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'
import type {
  RelationIntent,
  WriteRelation,
} from '../ports/outbound/repository-manage-issue-relations.out-port.ts'

export async function manageIssueRelations(
  intent: RelationIntent,
  canManageSource: boolean,
  canManageTarget: boolean,
  write: WriteRelation,
) {
  if (!canManageSource || (intent.kind === 'sub-issue' && !canManageTarget))
    return { status: 'forbidden' } as const
  return (await write(intent)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}

type RelationAccess = { ownerId: string; ownerVersion: number | null; triageRole: boolean }

/** Resolve each side under the same actor. The writer revalidates observed versions atomically. */
export async function changeIssueRelation(
  subject: string,
  intent: RelationIntent & { subject: string; repositoryId: string },
  read: (actor: string, repositoryId: string) => Promise<RelationAccess | undefined>,
  writer: (
    subject: string,
    repositoryId: string,
    source: RelationAccess,
    target: RelationAccess,
    replacement?: RelationAccess,
  ) => WriteRelation,
) {
  if (!matchesRequiredSubject(subject, intent.subject)) return { status: 'forbidden' } as const
  const access = (id: string) => read(subject, id)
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
    writer(subject, intent.repositoryId, source, target, replacement || undefined),
  )
}
