import {
  canWriteAnnouncement,
  isPublishedAnnouncement,
} from '../domain/repository-content-announcement.aggregate.ts'
import { matchesRequiredSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'
import type { UnitOfWork } from '../../../core/transaction/transaction-unit-of-work.core.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import {
  announcementSource,
  readAnnouncementPublication,
} from './repository-announcement-source.service.ts'
import type { AnnouncementReadPorts } from './repository-announcement-source.service.ts'
import type {
  Announcement,
  AnnouncementReference,
} from '../domain/repository-content-announcement.aggregate.ts'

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

/** Do not disclose which of the requested references are unavailable. */
export async function readVisibleAnnouncementFeed(
  references: ReadonlyArray<AnnouncementReference>,
  ports: AnnouncementReadPorts,
) {
  const entries = await readAnnouncementFeed(references, async (reference) => {
    const source = await announcementSource(reference, ports.repository)
    if (!source) return
    const result = await readAnnouncementPublication(
      reference,
      source.access,
      ports.store(reference, source.location.ownerGeneration),
    )
    if (result.status === 'ok') return result.record
  })
  return { status: 'ok', entries } as const
}

export async function readAnnouncementList(
  subject: string,
  input: { subject: string; ownerId: string; repositoryId: string; cursor?: string },
  ports: {
    snapshot: UnitOfWork['run']
    repository: (
      scope: TransactionScope,
      id: string,
    ) => ReturnType<AnnouncementReadPorts['repository']>
    page: (
      scope: TransactionScope,
      source: Source,
      cursor?: string,
    ) => Promise<{ records: ReadonlyArray<Published>; nextCursor: string | null } | undefined>
  },
) {
  if (!matchesRequiredSubject(subject, input.subject)) return { status: 'forbidden' } as const
  return ports.snapshot(async (scope) => {
    const source = await announcementSource(input, (id) => ports.repository(scope, id))
    if (!source) return { status: 'not-found' } as const
    const result = await ports.page(scope, source.location, input.cursor)
    if (!result) return { status: 'invalid' } as const
    return {
      status: 'ok',
      rows: result.records
        .filter(isPublishedAnnouncement)
        .map(({ id, title, body, version, publishedAt }) => ({
          id,
          title,
          body,
          version,
          publishedAt,
        })),
      nextCursor: result.nextCursor,
      canWrite: canWriteAnnouncement(source.access),
    } as const
  })
}

/** Discovery may run outside the snapshot. Authorization, disclosure, and receipts cannot. */
export async function discoverAnnouncementInbox(ports: {
  directory: () => Promise<
    | { status: 'ok'; accounts: Parameters<typeof announcementCandidates>[0] }
    | { status: 'forbidden' }
  >
  direct: () => Promise<Parameters<typeof announcementCandidates>[1]>
  list: Parameters<typeof announcementCandidates>[2]
  read: (repositories: ReadonlySet<string>) => ReturnType<typeof readAnnouncementInbox>
}) {
  const [directory, direct] = await Promise.all([ports.directory(), ports.direct()])
  if (directory.status !== 'ok') return directory
  const repositories = await announcementCandidates(directory.accounts, direct, ports.list)
  if (!repositories) return { status: 'limit' } as const
  return ports.read(repositories)
}
