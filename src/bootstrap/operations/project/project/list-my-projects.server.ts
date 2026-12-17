import { matchesExpectedSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/index.server.ts'
import { readResourceOwnerAccess } from '../../iam/resource-owner-access.server.ts'
import type { ProjectListSelection } from '../../../../contexts/project/contracts/application.ts'
import { listMyProjects } from '../../../../contexts/project/contracts/application.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'

export async function listMyProjectsForActor(
  { subject }: Principal,
  {
    organizationId,
    expectedSubject,
    ...selection
  }: ProjectListSelection & { organizationId?: string; expectedSubject?: string },
) {
  if (!matchesExpectedSubject(subject, expectedSubject)) return { status: 'forbidden' } as const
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
