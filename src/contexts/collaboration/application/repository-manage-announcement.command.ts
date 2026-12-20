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
