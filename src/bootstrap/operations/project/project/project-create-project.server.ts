import type { Principal } from '../../account/account-principal.server.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project-main.server.ts'
import { resolveResourceWriteOwner } from '../../iam/iam-resource-owner-access.server.ts'
import { createProject } from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import type { CreateProjectInput } from '../../../../contexts/collaboration/contracts/project-application.api.ts'

export function createProjectForActor({ subject }: Principal, input: CreateProjectInput) {
  return createProject(
    subject,
    input,
    resolveResourceWriteOwner,
    firestoreProjects(adminFirestore()).createForRequest,
  )
}
