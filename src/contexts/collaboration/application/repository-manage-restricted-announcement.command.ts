import type { RestrictedAnnouncementStore } from '../ports/outbound/repository-manage-restricted-announcement.out-port.ts'
import type {
  RestrictedAccess,
  RestrictedAnnouncement,
  RestrictedCommand,
} from '../domain/repository-content-restricted-announcement.policy.ts'
import {
  decideRestricted,
  permitsAdoption,
} from '../domain/repository-content-restricted-announcement.policy.ts'

export async function manageRestrictedAnnouncement(
  command: RestrictedCommand,
  facts: RestrictedAnnouncement,
  access: RestrictedAccess,
  store: RestrictedAnnouncementStore,
) {
  if (!permitsAdoption(facts, access)) return { status: 'forbidden' } as const
  const current = await store.read()
  const result = decideRestricted(command, facts, current, access.subject)
  if (result.status === 'ok' && result.record !== current) store.save(result.record)
  return result
}
