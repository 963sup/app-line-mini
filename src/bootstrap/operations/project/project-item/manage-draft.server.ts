import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { readResourceOwnerAccess } from '../../iam/resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'
import {
  applyProjectEdit,
  manageDraft,
} from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import type { DraftChange } from '../../../../contexts/collaboration/contracts/project-application.api.ts'

export function manageDraftForActor(
  { subject }: Principal,
  input: DraftChange & { subject: string },
) {
  const store = firestoreProjects(adminFirestore())
  return applyProjectEdit(
    subject,
    input,
    { read: store.read, access: readResourceOwnerAccess },
    manageDraft,
    (owner) => store.writeDraft(owner),
  )
}
