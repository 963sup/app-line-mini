import { matchesRequiredSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'

export type ProjectOwner = { ownerId: string; ownerVersion: number | null; projectNumber?: number }
export type ReadOwner = (
  subject: string,
  ownerId: string,
) => Promise<(ProjectOwner & { canManage: boolean }) | undefined>
export type ProjectAccess = {
  read: (id: string) => Promise<{ ownerId: string } | undefined>
  access: ReadOwner
}

/** Bind the observed owner version to a write. The persistence port must recheck it at commit. */
export async function projectAccess(subject: string, projectId: string, sources: ProjectAccess) {
  const project = await sources.read(projectId)
  if (project?.ownerId) return sources.access(subject, project.ownerId)
}

/** All subject-bound single-project edits conceal absent membership before evaluating management. */
export async function applyProjectEdit<
  TIntent extends { subject: string; projectId: string },
  TWrite,
  TResult,
>(
  subject: string,
  intent: TIntent,
  sources: ProjectAccess,
  command: (intent: TIntent, allowed: boolean, write: TWrite) => Promise<TResult>,
  writer: (owner: ProjectOwner) => TWrite,
) {
  if (!matchesRequiredSubject(subject, intent.subject)) return { status: 'forbidden' } as const
  const owner = await projectAccess(subject, intent.projectId, sources)
  if (!owner) return { status: 'not-found' } as const
  return command(intent, owner.canManage, writer(owner))
}
