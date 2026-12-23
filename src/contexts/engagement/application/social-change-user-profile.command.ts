import type { ProfileStatusCommand } from '../domain/social-profile-status.vo.ts'

import type { ProfileChange } from '../ports/inbound/social-change-user-profile.in-port.ts'

/** Select one profile operation. Account erasure belongs to IAM. */
export async function changeUserProfile(
  subject: string,
  command: ProfileChange,
  ports: {
    status: (
      uid: string,
      status: ProfileStatusCommand,
    ) => Promise<{ status: 'not-found' | 'forbidden' | 'conflict' } | { status: 'ok' }>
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
  if (command.action === 'set-status' || command.action === 'clear-status') {
    if (command.expectedSubject !== subject) return { status: 'forbidden' } as const
    return ports.status(subject, command)
  }
  const action: string = command.action
  if (action !== 'rename' || !command.name.trim()) return { status: 'forbidden' } as const
  const renamed = await ports.rename(subject, command.name, command.bio, command.details)
  return renamed
    ? { status: 'ok', user: { id: subject, name: command.name } }
    : { status: 'not-found' }
}
