import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { readResourceOwnerAccess } from '../../iam/iam-resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project-main.server.ts'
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
