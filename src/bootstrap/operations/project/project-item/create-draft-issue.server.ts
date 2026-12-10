import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { readResourceOwnerAccess } from '../../iam/resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'
import { createDraftIssue } from '../../../../contexts/project/contracts/application.ts'
import type { DraftIntent } from '../../../../contexts/project/contracts/application.ts'
export async function createDraftIssueForActor(
  actor: { subject: string },
  input: DraftIntent & { subject: string },
) {
  if (actor.subject !== input.subject) return { status: 'forbidden' } as const
  const store = firestoreProjects(adminFirestore())
  const ownerId = (await store.read(input.projectId))?.ownerId
  const access = ownerId && (await readResourceOwnerAccess(actor.subject, ownerId))
  if (!access) return { status: 'not-found' } as const
  return createDraftIssue(input, access.canManage, store.createDraft(actor.subject, access))
}
