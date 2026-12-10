import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { readRepositoryOwner } from '../../repository/collaboration.server.ts'
import { readResourceOwnerAccess } from '../../iam/resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'
import { convertDraftIssue } from '../../../../contexts/project/contracts/application.ts'
import type { ConversionIntent } from '../../../../contexts/project/contracts/application.ts'
export async function convertDraftIssueForActor(
  { subject }: { subject: string },
  input: ConversionIntent & { subject: string },
) {
  if (subject !== input.subject) return { status: 'forbidden' } as const
  const db = adminFirestore()
  const store = firestoreProjects(db)
  const [project, repo] = await Promise.all([
    store
      .read(input.projectId)
      .then((record) => record && readResourceOwnerAccess(subject, record.ownerId)),
    readRepositoryOwner(input.repositoryId, subject).then((owner) =>
      owner ? readResourceOwnerAccess(subject, owner) : undefined,
    ),
  ])
  if (!project || !repo) return { status: 'not-found' } as const
  return convertDraftIssue(
    input,
    project.canManage && repo.canManage,
    store.convertDraft(subject, project, repo),
  )
}
