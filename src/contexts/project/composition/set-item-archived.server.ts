import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { workspaceAccess } from '../../../composition/workspace-access.server.ts'
import { firestoreProjects } from '../adapters/out/firestore-project.server.ts'
import { execute } from '../application/commands/set-item-archived.ts'
import type { ItemArchiveIntent } from '../application/ports/out/set-item-archived.ts'
export async function perform(
  { subject }: { subject: string },
  input: ItemArchiveIntent & { subject: string },
) {
  if (subject !== input.subject) return { status: 'forbidden' } as const
  const store = firestoreProjects(identityFirestore())
  const ownerId = (await store.read(input.projectId))?.ownerId
  const scope = ownerId && (await workspaceAccess(subject, ownerId))
  if (!scope) return { status: 'not-found' } as const
  return execute(input, scope.canManage, store.writeItemArchive(subject, scope))
}
