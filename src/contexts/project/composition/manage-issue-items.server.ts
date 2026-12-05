import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { workspaceAccess } from '../../../composition/workspace-access.server.ts'
import { firestoreProjects } from '../adapters/out/firestore-project.server.ts'
import { execute, type Command } from '../application/commands/manage-issue-items.ts'

export async function perform(
  { subject }: { subject: string },
  command: Command & { projectId: string },
) {
  const store = firestoreProjects(identityFirestore())
  const owner = (await store.read(command.projectId))?.ownerId
  const scope = owner && (await workspaceAccess(subject, owner))
  if (!scope) return { status: 'not-found' }
  if (!scope.canManage) return { status: 'forbidden' }
  if (command.action === 'add' && !(await store.hasReadableIssue(command.issueId, subject))) return { status: 'not-found' }
  return execute(command, store.issueItems(command.projectId, subject, scope))
}
