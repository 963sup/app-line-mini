import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { workspaceAccess } from '../../../composition/workspace-access.server.ts'
import { firestoreRepositories, firestoreIssues } from './persistence.server.ts'
import { execute } from '../application/queries/list-issues.ts'

export async function perform(
  { subject }: { subject: string },
  { repositoryId, expectedSubject }: { repositoryId: string; expectedSubject?: string },
) {
  if (expectedSubject !== undefined && expectedSubject !== subject)
    return { status: 'forbidden' } as const
  const db = identityFirestore()
  const owner = await firestoreRepositories(db).readableOwner(repositoryId, subject)
  const access = owner && (await workspaceAccess(subject, owner))
  if (!access) return { status: 'not-found' }
  return execute(repositoryId, access.canManage, (id) => firestoreIssues(db).list({ ...access, id, subject }))
}
