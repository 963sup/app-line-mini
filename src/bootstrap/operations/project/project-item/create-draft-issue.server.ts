import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { readResourceOwnerAccess } from '../../iam/resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'
import {
  applyProjectEdit,
  createDraftIssue,
} from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import type { DraftIntent } from '../../../../contexts/collaboration/contracts/project-application.api.ts'

export function createDraftIssueForActor(
  { subject }: Principal,
  input: DraftIntent & { subject: string },
) {
  const store = firestoreProjects(adminFirestore())
  return applyProjectEdit(
    subject,
    input,
    { read: store.read, access: readResourceOwnerAccess },
    createDraftIssue,
    (owner) => store.createDraft(subject, owner),
  )
}
