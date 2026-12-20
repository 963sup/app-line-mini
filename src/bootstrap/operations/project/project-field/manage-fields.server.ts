import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { readResourceOwnerAccess } from '../../iam/resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'
import {
  applyProjectEdit,
  manageFields,
} from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import type { FieldAction } from '../../../../contexts/collaboration/contracts/project-application.api.ts'

export function manageFieldsForActor(
  { subject }: Principal,
  input: FieldAction & { subject: string },
) {
  const store = firestoreProjects(adminFirestore())
  return applyProjectEdit(
    subject,
    input,
    { read: store.read, access: readResourceOwnerAccess },
    manageFields,
    (owner) => store.writeField(subject, owner),
  )
}
