import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreRepositoryScope } from '../../repository/repository-access.server.ts'
import { readResourceOwnerAccess } from '../../iam/iam-resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project-main.server.ts'
import { convertDraftIssueForActor as apply } from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import type { ConversionIntent } from '../../../../contexts/collaboration/contracts/project-application.api.ts'

export function convertDraftIssueForActor(
  { subject }: Principal,
  input: ConversionIntent & { subject: string },
) {
  const store = firestoreProjects(adminFirestore())
  return apply(subject, input, {
    read: store.read,
    access: readResourceOwnerAccess,
    destination: firestoreRepositoryScope,
    convert: store.convertDraft,
  })
}
