import type { Principal } from '../../account/principal.server.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'
import { resolveResourceWriteOwner } from '../../iam/resource-owner-access.server.ts'
import { createProject } from '../../../../contexts/collaboration/project/contracts/application.ts'
import type { CreateProjectInput } from '../../../../contexts/collaboration/project/contracts/application.ts'

export function createProjectForActor({ subject }: Principal, input: CreateProjectInput) {
  return createProject(
    subject,
    input,
    resolveResourceWriteOwner,
    firestoreProjects(adminFirestore()).createForRequest,
  )
}
