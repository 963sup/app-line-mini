import type { BasePermission, Port } from '../ports/out/manage-access.ts'

export type Command =
  | { action: 'inspect' }
  | { action: 'set-base'; expectedVersion: number; permission: BasePermission }
  | { action: 'grant' | 'revoke'; expectedVersion: number; repositoryId: string; teamId: string }

export async function execute(command: Command, store: Port) {
  const settings = await store.inspect(
    command.action === 'grant' || command.action === 'revoke' ? command.repositoryId : undefined,
  )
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
  )
  return { status: changed ? 'ok' : 'conflict' }
}
