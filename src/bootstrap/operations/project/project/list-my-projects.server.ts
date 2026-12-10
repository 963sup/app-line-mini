import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { readResourceOwnerAccess } from '../../iam/resource-owner-access.server.ts'
import { listMyProjects } from '../../../../contexts/project/contracts/application.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'

export async function listMyProjectsForActor(
  { subject }: { subject: string },
  {
    organizationId,
    expectedSubject,
    ...selection
  }: {
    organizationId?: string
    expectedSubject?: string
    projectNumber?: number
    summaryOnly?: true
  },
) {
  if (expectedSubject !== undefined && expectedSubject !== subject)
    return { status: 'forbidden' } as const
  const store = firestoreProjects(adminFirestore())
  if (organizationId) {
    const scope = await readResourceOwnerAccess(subject, organizationId)
    if (!scope || scope.ownerVersion === null) return { status: 'forbidden' } as const
    const { ownerVersion } = scope
    return {
      ...(await listMyProjects(organizationId, (ownerId) =>
        store.list(ownerId, subject, ownerVersion, selection),
      )),
      canCreate: scope.canManage,
    }
  }
  return listMyProjects(subject, (ownerId) => store.list(ownerId, subject, undefined, selection))
}
