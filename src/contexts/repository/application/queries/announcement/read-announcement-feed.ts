import { isPublishedAnnouncement } from '../../commands/announcement/manage-announcement.ts'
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

// The inbox is a complete result. Never present a truncated set as authoritative.
const inboxCapacity = 500

/** Discovery is bounded and deduplicated. Membership and direct listings cannot authorize disclosure. */
export async function announcementCandidates(
  accounts: ReadonlyArray<{ id: string; kind: string }>,
  direct: ReadonlyArray<{ id: string }>,
  list: (ownerId: string) => Promise<ReadonlyArray<{ id: string }>>,
) {
  const owners = accounts.filter((account) => account.kind !== 'Enterprise')
  if (owners.length > inboxCapacity) return
  const repositories = new Set(direct.map(({ id }) => id))
  if (repositories.size > inboxCapacity) return
  for (const account of owners) {
    for (const { id } of await list(account.id)) repositories.add(id)
    if (repositories.size > inboxCapacity) return
  }
  return repositories
}

type Source = { ownerId: string; ownerGeneration: number; repositoryId: string }
type Published = Announcement & { publishedAt: number }

/** All ports share one viewer's read snapshot. Count physical candidates before filtering.
 * Receipt versions are returned in the same order as the authorized source entries. */
export async function readAnnouncementInbox(
  repositories: ReadonlySet<string>,
  ports: {
    repository: (
      id: string,
    ) => Promise<{ ownerId: string; ownerGeneration: number; name: string } | undefined>
    page: (
      source: Source,
      remaining: number,
    ) => Promise<{ records: ReadonlyArray<Published>; scanned: number } | undefined>
    versions: (
      entries: ReadonlyArray<Source & { id: string }>,
    ) => Promise<ReadonlyArray<number | undefined>>
  },
) {
  let remaining = inboxCapacity
  const entries = []
  for (const repositoryId of repositories) {
    const repository = await ports.repository(repositoryId)
    if (!repository) continue
    const { ownerId, ownerGeneration, name: repositoryName } = repository
    const source = { ownerId, repositoryId, ownerGeneration }
    const page = await ports.page(source, remaining)
    if (!page) return { status: 'limit' } as const
    remaining -= page.scanned
    for (const record of page.records.filter(isPublishedAnnouncement))
      entries.push({ ...source, id: record.id, record, repositoryName })
  }
  const versions = await ports.versions(entries)
  return {
    status: 'ok',
    announcements: entries
      .map(({ ownerGeneration: _ownerGeneration, ...entry }, index) => ({
        ...entry,
        read: versions[index] === entry.record.version,
      }))
      .sort(
        (a, b) =>
          b.record.publishedAt - a.record.publishedAt ||
          a.repositoryId.localeCompare(b.repositoryId) ||
          a.id.localeCompare(b.id),
      ),
  } as const
}
