import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { readResourceOwnerAccess } from '../../iam/iam-resource-owner-access.server.ts'
import type { ProjectListSelection } from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import { listMyProjectsForActor as list } from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project-main.server.ts'

export function listMyProjectsForActor(
  { subject }: Principal,
  input: ProjectListSelection & { organizationId?: string; expectedSubject?: string },
) {
  return list(subject, input, readResourceOwnerAccess, firestoreProjects(adminFirestore()).list)
}
