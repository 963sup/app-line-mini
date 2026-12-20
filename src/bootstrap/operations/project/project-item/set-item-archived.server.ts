import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { readResourceOwnerAccess } from '../../iam/resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'
import {
  applyProjectEdit,
  setItemArchived,
} from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import type { ItemArchiveIntent } from '../../../../contexts/collaboration/contracts/project-application.api.ts'

export function setItemArchivedForActor(
  { subject }: Principal,
  input: ItemArchiveIntent & { subject: string },
) {
  const store = firestoreProjects(adminFirestore())
  return applyProjectEdit(
    subject,
    input,
    { read: store.read, access: readResourceOwnerAccess },
    setItemArchived,
    (owner) => store.writeItemArchive(subject, owner),
  )
}
