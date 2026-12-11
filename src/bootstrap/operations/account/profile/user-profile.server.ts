import type { Principal } from '../principal.server.ts'
import type { ProfileStatusCommand } from '../../../../contexts/account/contracts/persistence.ts'
import {
  renameFirestoreProfile,
  writeFirestoreProfileStatus,
} from '../../../dependencies/account/firestore/profile.server.ts'
import { removeFirestoreProfile } from '../identity-deletion.server.ts'

export async function changeUserProfile(
  { subject }: Principal,
  command:
    | ProfileStatusCommand
    | { action: 'delete' }
    | {
        action: 'rename'
        name: string
        bio?: string
        details?: { company?: string; location?: string; avatarUrl?: string }
      },
): Promise<
  | { status: 'ok'; user: { id: string; name: string } }
  | { status: 'ok' }
  | { status: 'forbidden' | 'conflict' | 'not-found' }
> {
  if (command.action === 'set-status' || command.action === 'clear-status') {
    if (command.expectedSubject !== subject) return { status: 'forbidden' } as const
    return writeFirestoreProfileStatus(subject, command)
  }
  if (command.action === 'delete') {
    const removed = await removeFirestoreProfile(subject)
    return removed ? { status: 'ok' } : { status: 'conflict' }
  }
  const renamed = await renameFirestoreProfile(subject, command.name, command.bio, command.details)
  return renamed
    ? { status: 'ok', user: { id: subject, name: command.name } }
    : { status: 'not-found' }
}
