import type { Announcement } from '../domain/repository-content-announcement.model.ts'

/** Both operations participate in the transaction that reads the current source authorization. */
export interface AnnouncementStore {
  /** Null blocks an existing record with a different identity or ownership generation. */
  read: () => Promise<Announcement | null | undefined>
  save: (record: Announcement) => void
}
