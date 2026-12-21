import {
  announcementSource,
  readAnnouncementPublication,
} from './repository-announcement-source.service.ts'
import type { AnnouncementReadPorts } from './repository-announcement-source.service.ts'
import { decideAnnouncement } from '../domain/repository-content-announcement.aggregate.ts'
import type {
  AnnouncementCommand,
  AnnouncementReference,
  RepositoryAccess,
} from '../domain/repository-content-announcement.aggregate.ts'
import type { AnnouncementStore } from '../domain/repository-content-announcement.repository.ts'

/** Authorization facts and the versioned record must come from the same transaction. */
export async function manageAnnouncement(
  command: AnnouncementCommand,
  access: RepositoryAccess,
  store: AnnouncementStore,
) {
  const result = decideAnnouncement(await store.read(), command, access)
  if (result.status !== 'ok') return result
  if (result.write) store.save(result.write)
  return result.record
    ? ({ status: 'ok', record: result.record } as const)
    : ({ status: 'ok' } as const)
}

type AnnouncementPorts = {
  repository: AnnouncementReadPorts['repository']
  store: (target: AnnouncementReference, generation: number) => AnnouncementStore
}

/** Resolve the current source before any read or change in this attempt. */
export async function operateAnnouncement(command: AnnouncementCommand, ports: AnnouncementPorts) {
  const source = await announcementSource(command, ports.repository)
  if (!source) return { status: 'not-found' } as const
  return manageAnnouncement(
    command,
    source.access,
    ports.store(command, source.location.ownerGeneration),
  )
}

/** Notification checks the displayed version before recording a receipt. Resolve the source generation once, then re-read publication in that same attempt. */
export async function acknowledgeAnnouncement<TResult>(
  target: AnnouncementReference & { version: number },
  ports: AnnouncementReadPorts,
  mark: (
    version: number,
    read: () => ReturnType<typeof readAnnouncementPublication>,
    generation: number,
  ) => Promise<TResult>,
) {
  const source = await announcementSource(target, ports.repository)
  if (!source) return { status: 'not-found' } as const
  const { ownerGeneration } = source.location
  return mark(
    target.version,
    () =>
      readAnnouncementPublication(
        target,
        { canManage: false, archived: source.access.archived },
        ports.store(target, ownerGeneration),
      ),
    ownerGeneration,
  )
}
