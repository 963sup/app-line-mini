import type {
  InterfaceLocale,
  InterfaceLocaleCommand,
} from '../../../domain/profile/interface-locale.ts'
import type { ProfileStatusCommand } from '../../../domain/profile/status.ts'

export type ProfileChange =
  | InterfaceLocaleCommand
  | ProfileStatusCommand
  | { action: 'delete' }
  | {
      action: 'rename'
      name: string
      bio?: string
      details?: { company?: string; location?: string; avatarUrl?: string }
    }

/** Select one profile operation. Deletion reports the durable Account result even when Auth retries. */
export async function changeUserProfile(
  subject: string,
  command: ProfileChange,
  ports: {
    locale: (
      uid: string,
      locale: InterfaceLocale,
    ) => Promise<{ status: 'not-found' } | { status: 'ok' }>
    status: (
      uid: string,
      status: ProfileStatusCommand,
    ) => Promise<{ status: 'not-found' | 'forbidden' | 'conflict' } | { status: 'ok' }>
    remove: (uid: string) => Promise<boolean>
    rename: (
      uid: string,
      name: string,
      bio?: string,
      details?: Extract<ProfileChange, { action: 'rename' }>['details'],
    ) => Promise<boolean>
  },
): Promise<
  | { status: 'ok'; user: { id: string; name: string } }
  | { status: 'ok' }
  | { status: 'forbidden' | 'conflict' | 'not-found' }
> {
  if (command.action === 'set-interface-locale') {
    if (command.expectedSubject !== subject) return { status: 'forbidden' }
    return ports.locale(subject, command.locale)
  }
  if (command.action === 'set-status' || command.action === 'clear-status') {
    if (command.expectedSubject !== subject) return { status: 'forbidden' } as const
    return ports.status(subject, command)
  }
  if (command.action === 'delete') {
    const removed = await ports.remove(subject)
    return removed ? { status: 'ok' } : { status: 'conflict' }
  }
  const renamed = await ports.rename(subject, command.name, command.bio, command.details)
  return renamed
    ? { status: 'ok', user: { id: subject, name: command.name } }
    : { status: 'not-found' }
}
