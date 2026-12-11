import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreRepositoryScope } from '../../repository/access.server.ts'
import { readResourceOwnerAccess } from '../../iam/resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'
import { convertDraftIssue } from '../../../../contexts/project/contracts/application.ts'
import type { ConversionIntent } from '../../../../contexts/project/contracts/application.ts'
export async function convertDraftIssueForActor(
  { subject }: Principal,
  input: ConversionIntent & { subject: string },
) {
  if (subject !== input.subject) return { status: 'forbidden' } as const
  const db = adminFirestore()
  const store = firestoreProjects(db)
  const [project, repo] = await Promise.all([
    store
      .read(input.projectId)
      .then((record) => record && readResourceOwnerAccess(subject, record.ownerId)),
    firestoreRepositoryScope(subject, input.repositoryId),
  ])
  if (!project || !repo) return { status: 'not-found' } as const
  return convertDraftIssue(input, project.canManage, store.convertDraft(subject, project, repo))
}
