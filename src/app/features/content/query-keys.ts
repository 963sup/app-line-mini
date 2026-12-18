/** Personal projection shared by the source reader, its writers and access changes. */
export const announcementInboxKey = (subject: string) =>
  ['content.announcement-inbox', subject] as const

export const repositoryAnnouncementsKey = (subject: string) =>
  ['content.announcement.list', subject] as const
