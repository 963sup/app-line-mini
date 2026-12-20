import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { readResourceOwnerAccess } from '../../iam/iam-resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project-main.server.ts'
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
