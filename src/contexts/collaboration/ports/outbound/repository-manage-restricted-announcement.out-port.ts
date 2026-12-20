import type { RestrictedAnnouncement } from '../../domain/repository-content-restricted-announcement.policy.ts'

/** Read and save the announcement under the same source authorization snapshot. */
export type RestrictedAnnouncementStore = {
  /** Null means the stored identity, ownership generation or source does not match. Only undefined is absent. */
  read: () => Promise<RestrictedAnnouncement | undefined | null>
  save: (record: RestrictedAnnouncement) => void
}
