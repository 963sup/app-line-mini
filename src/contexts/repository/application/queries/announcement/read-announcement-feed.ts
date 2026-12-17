import type {
  Announcement,
  AnnouncementReference,
} from '../../../domain/announcement/announcement.ts'

/** Collect currently published announcements in the order requested by the viewer. */
export async function readAnnouncementFeed(
  references: ReadonlyArray<AnnouncementReference>,
  read: (reference: AnnouncementReference) => Promise<Announcement | undefined>,
) {
  const unique = new Map(
    references.map((reference) => [
      JSON.stringify([reference.ownerId, reference.repositoryId, reference.id]),
      reference,
    ]),
  )
  const records = await Promise.all(
    [...unique.values()].map(async (reference) => {
      const record = await read(reference)
      if (record) return { ...reference, record }
    }),
  )
  return records.filter((entry) => entry !== undefined)
}
