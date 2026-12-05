import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreRepositories } from '../../repository/composition/persistence.server.ts'
import { workspaceAccess } from '../../../composition/workspace-access.server.ts'
import { execute } from '../application/commands/manage-repository-links.ts'
import type { RepositoryLink } from '../application/ports/out/manage-repository-links.ts'
import { firestoreProjects } from '../adapters/out/firestore-project.server.ts'

export async function perform(
  actor: { subject: string },
  input: RepositoryLink & { subject: string },
) {
  if (actor.subject !== input.subject) return { status: 'forbidden' } as const
  const db = identityFirestore()
  const ownerId = await firestoreRepositories(db).readableOwner(input.repositoryId, actor.subject)
  const scope = ownerId && (await workspaceAccess(actor.subject, ownerId))
  if (!scope) return { status: 'not-found' } as const
  return execute(input, scope.canManage, firestoreProjects(db).writeRepositoryLink(actor.subject, scope))
}
