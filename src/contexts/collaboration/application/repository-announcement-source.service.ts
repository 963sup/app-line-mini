import { decideAnnouncement } from '../domain/repository-content-announcement.aggregate.ts'
import type {
  AnnouncementReference,
  RepositoryAccess,
} from '../domain/repository-content-announcement.aggregate.ts'
import type { AnnouncementStore } from '../domain/repository-content-announcement.repository.ts'

type RepositoryReader = (id: string) => Promise<
  | {
      ownerId: string
      ownerGeneration: number
      archived: boolean
      ownerAccess?: { canManage: boolean }
    }
  | undefined
>
/** Only read a publication in its authorized source snapshot. */
export type AnnouncementReadPorts = {
  repository: RepositoryReader
  store: (target: AnnouncementReference, generation: number) => Pick<AnnouncementStore, 'read'>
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

/** Recheck the publication for a feed or receipt without granting a source write. */
export async function readAnnouncementPublication(
  target: AnnouncementReference,
  access: RepositoryAccess,
  store: Pick<AnnouncementStore, 'read'>,
) {
  return decideAnnouncement(await store.read(), { ...target, action: 'read' }, access)
}
