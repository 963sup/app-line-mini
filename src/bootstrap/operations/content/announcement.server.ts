import type { TransactionScope } from '../../../core/transaction/scope.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import { matchesRequiredSubject } from '../../../core/authorization/expected-subject.ts'
import {
  canWriteAnnouncement,
  isPublishedAnnouncement,
  manageAnnouncement,
  readAnnouncementFeed,
} from '../../../contexts/repository/contracts/application.ts'
import type {
  AnnouncementCommand,
  AnnouncementReference,
} from '../../../contexts/repository/contracts/application.ts'
import {
  adminFirestore,
  firestoreTransaction,
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../infrastructure/index.server.ts'
import {
  announcementStore,
  listNativeAnnouncements,
  readNativeAnnouncements,
} from '../../../infrastructure/persistence/repository/firestore/announcement.server.ts'
import { markVisibleAnnouncementRead } from '../../../contexts/iam/contracts/application.ts'
import {
  announcementReadReceipt,
  readAnnouncementReceipts,
} from '../../../infrastructure/persistence/repository/firestore/announcement-read.server.ts'
import { listMyAccountsForActor } from '../account/directory/list-my-accounts.server.ts'
import {
  readDirectRepositoryList,
  readRepositoryList,
  readRepositorySummary,
} from '../repository/collaboration.server.ts'

async function announcementInScope(
  scope: TransactionScope,
  subject: string,
  command: AnnouncementCommand,
) {
  const { db, transaction: tx } = firestoreTransaction(scope)
  const repository = await readRepositorySummary(scope, command.repositoryId, subject)
  if (!repository || repository.ownerId !== command.ownerId) return { status: 'not-found' } as const
  const store = announcementStore(db, tx, command, repository.ownerGeneration)
  return manageAnnouncement(
    command,
    { canManage: repository.ownerAccess?.canManage === true, archived: repository.archived },
    store,
  )
}

export function performAnnouncement(
  { subject }: Principal,
  command: AnnouncementCommand,
  db = adminFirestore(),
) {
  return firestoreUnitOfWork(db).run((scope) => announcementInScope(scope, subject, command))
}

export function performAnnouncementFeed(
  { subject }: Principal,
  references: ReadonlyArray<AnnouncementReference>,
  db = adminFirestore(),
) {
  return readFirestoreSnapshot(db, async (scope) => ({
    status: 'ok' as const,
    entries: await readAnnouncementFeed(references, async (reference) => {
      const result = await announcementInScope(scope, subject, {
        ...reference,
        action: 'read',
      })
      if (result.status === 'ok') return result.record
    }),
  }))
}

// The personal inbox has a complete-result contract, not a page contract.
const announcementInboxCapacity = 500

/** Candidate discovery is followed by full source authorization inside the read snapshot.
 * Bound source and announcement work before reading receipts; never return a partial inbox as complete. */
export async function performAnnouncementInbox(actor: Principal, db = adminFirestore()) {
  const { subject } = actor
  const [directory, direct] = await Promise.all([
    listMyAccountsForActor(actor, {}),
    readDirectRepositoryList(subject),
  ])
  if (directory.status !== 'ok') return directory
  const owners = directory.accounts.filter((account) => account.kind !== 'Enterprise')
  if (owners.length > announcementInboxCapacity) return { status: 'limit' } as const
  const repositories = new Set(direct.map(({ id }) => id))
  if (repositories.size > announcementInboxCapacity) return { status: 'limit' } as const
  for (const account of owners) {
    for (const { id } of await readRepositoryList(account.id, subject)) repositories.add(id)
    if (repositories.size > announcementInboxCapacity) return { status: 'limit' } as const
  }
  return readFirestoreSnapshot(db, async (scope) => {
    const { transaction: tx } = firestoreTransaction(scope)
    let remaining = announcementInboxCapacity
    const entries = []
    for (const repositoryId of repositories) {
      const repository = await readRepositorySummary(scope, repositoryId, subject)
      if (!repository) continue
      const { ownerId, ownerGeneration, name: repositoryName } = repository
      const source = { ownerId, repositoryId, ownerGeneration }
      const page = await readNativeAnnouncements(db, tx, source, remaining)
      if (!page) return { status: 'limit' } as const
      remaining -= page.scanned
      for (const record of page.records.filter(isPublishedAnnouncement))
        entries.push({ ...source, id: record.id, record, repositoryName })
    }
    const versions = await readAnnouncementReceipts(db, tx, subject, entries)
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
  })
}

/** Marks only the displayed version of an announcement the recipient can still read. */
export function markAnnouncementRead(
  { subject }: Principal,
  target: AnnouncementReference & { version: number },
  db = adminFirestore(),
) {
  return firestoreUnitOfWork(db).run(async (scope) => {
    const { transaction: tx } = firestoreTransaction(scope)

    const repository = await readRepositorySummary(scope, target.repositoryId, subject)
    if (!repository || repository.ownerId !== target.ownerId)
      return { status: 'not-found' } as const
    return markVisibleAnnouncementRead(
      target.version,
      () =>
        manageAnnouncement(
          { ...target, action: 'read' },
          { canManage: false, archived: repository.archived },
          announcementStore(db, tx, target, repository.ownerGeneration),
        ),
      announcementReadReceipt(db, tx, subject, {
        ...target,
        ownerGeneration: repository.ownerGeneration,
      }),
    )
  })
}

/** Lists published source announcements with write eligibility in one authorized snapshot. */
export function performAnnouncementList(
  { subject }: Principal,
  input: { ownerId: string; repositoryId: string; subject: string; cursor?: string },
  db = adminFirestore(),
) {
  if (!matchesRequiredSubject(subject, input.subject))
    return Promise.resolve({ status: 'forbidden' } as const)
  const { ownerId, repositoryId, cursor } = input
  return readFirestoreSnapshot(db, async (scope) => {
    const { transaction: tx } = firestoreTransaction(scope)

    const repository = await readRepositorySummary(scope, repositoryId, subject)
    if (!repository || repository.ownerId !== ownerId) return { status: 'not-found' } as const
    const page = await listNativeAnnouncements(
      db,
      tx,
      { ownerId, repositoryId, ownerGeneration: repository.ownerGeneration },
      cursor,
    )
    if (!page) return { status: 'invalid' } as const
    return {
      status: 'ok',
      rows: page.records.filter(isPublishedAnnouncement).map((row) => ({
        id: row.id,
        title: row.title,
        body: row.body,
        version: row.version,
        publishedAt: row.publishedAt,
      })),
      nextCursor: page.nextCursor,
      canWrite: canWriteAnnouncement({
        canManage: repository.ownerAccess?.canManage === true,
        archived: repository.archived,
      }),
    } as const
  })
}
