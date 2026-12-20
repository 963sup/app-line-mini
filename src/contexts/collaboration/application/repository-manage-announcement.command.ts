import { changeAnnouncement } from '../domain/repository-content-announcement.model.ts'
import type {
  Announcement,
  AnnouncementCommand,
  AnnouncementReference,
} from '../domain/repository-content-announcement.model.ts'
import type { AnnouncementStore } from './repository-announcement-store.out-port.ts'

/** A withdrawn announcement is retained but is absent from current read results. */
export function isPublishedAnnouncement(record: Announcement) {
  return record.state === 'published'
}

type RepositoryAccess = { canManage: boolean; archived: boolean }

/** Write eligibility after the repository has granted full read access. */
export function canWriteAnnouncement({ canManage, archived }: RepositoryAccess) {
  return canManage && !archived
}

/** Authorization facts and the versioned record must come from the same transaction. */
export async function manageAnnouncement(
  command: AnnouncementCommand,
  access: RepositoryAccess,
  store: AnnouncementStore,
) {
  const current = await store.read()
  if (current === null) return { status: 'not-found' } as const
  if (command.action === 'read') {
    if (!current || current.id !== command.id) return { status: 'not-found' } as const
    if (!isPublishedAnnouncement(current)) return { status: 'not-found' } as const

    return { status: 'ok', record: current } as const
  }
  if (!canWriteAnnouncement(access)) return { status: 'forbidden' } as const
  const next = changeAnnouncement(current, command)
  if (!next) return { status: 'conflict' } as const

  if (next !== current) store.save(next)
  if (next.state === 'withdrawn') return { status: 'ok' } as const
  return { status: 'ok', record: next } as const
}

type RepositoryReader = (id: string) => Promise<
  | {
      ownerId: string
      ownerGeneration: number
      archived: boolean
      ownerAccess?: { canManage: boolean }
    }
  | undefined
>
export type AnnouncementPorts = {
  repository: RepositoryReader
  store: (target: AnnouncementReference, generation: number) => AnnouncementStore
}

/** A repository transfer invalidates the previous owner's references. Only the live generation may be read or written. */
export async function announcementSource(
  { ownerId, repositoryId }: Pick<AnnouncementReference, 'ownerId' | 'repositoryId'>,
  read: RepositoryReader,
) {
  const repository = await read(repositoryId)
  if (!repository || repository.ownerId !== ownerId) return
  return {
    location: { ownerId, repositoryId, ownerGeneration: repository.ownerGeneration },
    access: {
      canManage: repository.ownerAccess?.canManage === true,
      archived: repository.archived,
    },
  }
}

export async function operateAnnouncement(command: AnnouncementCommand, ports: AnnouncementPorts) {
  const source = await announcementSource(command, ports.repository)
  if (!source) return { status: 'not-found' } as const
  return manageAnnouncement(
    command,
    source.access,
    ports.store(command, source.location.ownerGeneration),
  )
}

/** IAM owns versioned receipts. Resolve the source generation once, then re-read publication in that same attempt. */
export async function acknowledgeAnnouncement<TResult>(
  target: AnnouncementReference & { version: number },
  ports: AnnouncementPorts,
  mark: (
    version: number,
    read: () => ReturnType<typeof manageAnnouncement>,
    generation: number,
  ) => Promise<TResult>,
) {
  const source = await announcementSource(target, ports.repository)
  if (!source) return { status: 'not-found' } as const
  const { ownerGeneration } = source.location
  return mark(
    target.version,
    () =>
      manageAnnouncement(
        { ...target, action: 'read' },
        { canManage: false, archived: source.access.archived },
        ports.store(target, ownerGeneration),
      ),
    ownerGeneration,
  )
}
