import type { RepositoryRole } from '../../ports/out/access/manage-access.ts'
import type {
  BasePermission,
  ManageRepositoryAccess,
} from '../../ports/out/access/manage-access.ts'

export type ManageRepositoryAccessCommand =
  | { action: 'inspect'; repositoryId?: string }
  | { action: 'set-base'; expectedVersion: number; permission: BasePermission }
  | {
      action: 'grant' | 'revoke'
      expectedVersion: number
      repositoryId: string
      teamId: string
      role?: RepositoryRole
      accessVersion?: number
    }

export async function manageAccess(
  command: ManageRepositoryAccessCommand,
  store: ManageRepositoryAccess,
): Promise<
  | ({ status: 'ok' } & NonNullable<Awaited<ReturnType<ManageRepositoryAccess['inspect']>>>)
  | { status: 'ok' | 'forbidden' | 'conflict' | 'invalid' }
> {
  const settings = await store.inspect('repositoryId' in command ? command.repositoryId : undefined)
  if (!settings) return { status: 'forbidden' }
  if (command.action === 'inspect') return { status: 'ok', ...settings }
  if (settings.version !== command.expectedVersion) return { status: 'conflict' }
  if (command.action === 'set-base') {
    return {
      status: (await store.setBase(command.expectedVersion, command.permission))
        ? 'ok'
        : 'conflict',
    }
  }
  if (!settings.teams.some((team) => team.id === command.teamId)) return { status: 'invalid' }
  const changed = await store.teamRead(
    command.repositoryId,
    command.expectedVersion,
    command.teamId,
    command.action,
    command.role,
    command.accessVersion,
  )
  return { status: changed ? 'ok' : 'conflict' }
}
