import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { workspaceAccess } from '../../../composition/workspace-access.server.ts'
import { execute } from '../application/queries/list-my-projects.ts'
import { firestoreProjects } from '../adapters/out/firestore-project.server.ts'

export async function perform(
  { subject }: { subject: string },
  { organizationId, expectedSubject }: { organizationId?: string; expectedSubject?: string },
) {
  if (expectedSubject !== undefined && expectedSubject !== subject) return { status: 'forbidden' } as const
  const store = firestoreProjects(identityFirestore())
  if (organizationId) {
    const scope = await workspaceAccess(subject, organizationId)
    if (!scope || scope.ownerVersion === null) return { status: 'forbidden' }
    const { ownerVersion } = scope
    return {
      ...(await execute(organizationId, (ownerId) => store.list(ownerId, subject, ownerVersion))),
      canCreate: scope.canManage,
    }
  }
  return execute(subject, (ownerId) => store.list(ownerId, subject))
}
