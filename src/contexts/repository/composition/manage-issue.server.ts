import { repositoryEventBus } from '../../../composition/repository-event-bus.server.ts'
import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { workspaceAccess } from '../../../composition/workspace-access.server.ts'
import { firestoreRepositories, firestoreIssues } from './persistence.server.ts'
import { execute, type Command } from '../application/commands/manage-issue.ts'

export async function perform(
  { subject }: { subject: string },
  command: Command & { repositoryId: string; expectedSubject?: string },
) {
  if (command.expectedSubject !== undefined && command.expectedSubject !== subject)
    return { status: 'forbidden' } as const
  const db = identityFirestore()
  const repositories = firestoreRepositories(db)
  const owner = await repositories.readableOwner(command.repositoryId, subject)
  const access = owner && (await workspaceAccess(subject, owner))
  if (!access) return { status: 'not-found' }
  return execute(
    command,
    {
      canManage: access.canManage,
      canAssignTo: async (id) => (await repositories.readableOwner(command.repositoryId, id)) !== undefined,
    },
    firestoreIssues(db).commands({ ...access, id: command.repositoryId, subject }, repositoryEventBus(db)),
  )
}
