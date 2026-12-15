import type { Announcement } from '../../../../domain/announcement/announcement.ts'

/** Both operations participate in the transaction that reads the current source authorization. */
export interface AnnouncementStore {
  /** Null means this ID belongs to an earlier repository ownership generation. */
  read: () => Promise<Announcement | null | undefined>
  save: (record: Announcement) => void
}
