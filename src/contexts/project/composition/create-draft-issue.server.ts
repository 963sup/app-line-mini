import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { workspaceAccess } from '../../../composition/workspace-access.server.ts'
import { firestoreProjects } from '../adapters/out/firestore-project.server.ts'
import { execute } from '../application/commands/create-draft-issue.ts'
import type { DraftIntent } from '../application/ports/out/create-draft-issue.ts'
export async function perform(
  actor: { subject: string },
  input: DraftIntent & { subject: string },
) {
  if (actor.subject !== input.subject) return { status: 'forbidden' } as const
  const store = firestoreProjects(identityFirestore())
  const ownerId = (await store.read(input.projectId))?.ownerId
  const access = ownerId && (await workspaceAccess(actor.subject, ownerId))
  if (!access) return { status: 'not-found' } as const
  return execute(input, access.canManage, store.createDraft(actor.subject, access))
}
