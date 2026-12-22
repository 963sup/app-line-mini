import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { readResourceOwnerAccess } from '../../iam/iam-resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project-main.server.ts'
import {
  convertDraftIssueForActor as applyConversion,
  manageIssueItemsForActor as applyItems,
} from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import type {
  ConversionIntent,
  ManageIssueItemsCommand,
} from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import { firestoreRepositoryScope } from '../../repository/repository-access.server.ts'

export function manageIssueItemsForActor(
  { subject }: Principal,
  command: ManageIssueItemsCommand & {
    projectId: string
    address?: { ownerId: string; number: number }
  },
) {
  const store = firestoreProjects(adminFirestore())
  return applyItems(subject, command, {
    read: store.read,
    access: readResourceOwnerAccess,
    items: store.issueItems,
  })
}

export function convertDraftIssueForActor(
  { subject }: Principal,
  input: ConversionIntent & { subject: string },
) {
  const store = firestoreProjects(adminFirestore())
  return applyConversion(subject, input, {
    read: store.read,
    access: readResourceOwnerAccess,
    destination: firestoreRepositoryScope,
    convert: store.convertDraft,
  })
}
