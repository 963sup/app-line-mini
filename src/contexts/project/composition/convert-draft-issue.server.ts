import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreRepositories } from '../../repository/composition/persistence.server.ts'
import { workspaceAccess } from '../../../composition/workspace-access.server.ts'
import { firestoreProjects } from '../adapters/out/firestore-project.server.ts'
import { execute } from '../application/commands/convert-draft-issue.ts'
import type { ConversionIntent } from '../application/ports/out/convert-draft-issue.ts'
export async function perform(
  { subject }: { subject: string },
  input: ConversionIntent & { subject: string },
) {
  if (subject !== input.subject) return { status: 'forbidden' } as const
  const db = identityFirestore()
  const store = firestoreProjects(db)
  const [project, repo] = await Promise.all([
    store.read(input.projectId).then((record) => record && workspaceAccess(subject, record.ownerId)),
    firestoreRepositories(db).readableOwner(input.repositoryId, subject)
      .then((owner) => owner ? workspaceAccess(subject, owner) : undefined),
  ])
  if (!project || !repo) return { status: 'not-found' } as const
  return execute(
    input,
    project.canManage && repo.canManage,
    store.convertDraft(subject, project, repo),
  )
}
