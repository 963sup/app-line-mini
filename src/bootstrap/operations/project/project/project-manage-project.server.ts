import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import type { Principal } from '../../account/account-principal.server.ts'
import { resolveResourceWriteOwner } from '../../iam/iam-resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project-main.server.ts'
import { manageProjectForActor } from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import type { ProjectChange } from '../../../../contexts/collaboration/contracts/project-application.api.ts'

export function performProjectChange(actor: Principal, command: ProjectChange) {
  const { remove, rename, setClosed } = firestoreProjects(adminFirestore())
  return manageProjectForActor(actor.subject, command, resolveResourceWriteOwner, {
    remove,
    rename,
    setClosed,
  })
}
