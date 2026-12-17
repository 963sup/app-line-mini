import type { TransactionScope } from '../../../core/transaction/scope.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import { matchesRequiredSubject } from '../../../core/authorization/expected-subject.ts'
import {
  announcementCandidates,
  canWriteAnnouncement,
  isPublishedAnnouncement,
  manageAnnouncement,
  readAnnouncementFeed,
  readAnnouncementInbox,
} from '../../../contexts/repository/contracts/application.ts'
import type {
  AnnouncementCommand,
  AnnouncementReference,
} from '../../../contexts/repository/contracts/application.ts'
import {
  adminFirestore,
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
  const repository = await readRepositorySummary(scope, command.repositoryId, subject)
  if (!repository || repository.ownerId !== command.ownerId) return { status: 'not-found' } as const
  const store = announcementStore(scope, command, repository.ownerGeneration)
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

/** Discover sources outside the snapshot and bind every disclosure and receipt read to one attempt. */
export async function performAnnouncementInbox(actor: Principal, db = adminFirestore()) {
  const { subject } = actor
  const [directory, direct] = await Promise.all([
    listMyAccountsForActor(actor, {}),
    readDirectRepositoryList(subject),
  ])
  if (directory.status !== 'ok') return directory
  const repositories = await announcementCandidates(directory.accounts, direct, (ownerId) =>
    readRepositoryList(ownerId, subject),
  )
  if (!repositories) return { status: 'limit' } as const
  return readFirestoreSnapshot(db, (scope) =>
    readAnnouncementInbox(repositories, {
      repository: (id) => readRepositorySummary(scope, id, subject),
      page: (source, remaining) => readNativeAnnouncements(scope, source, remaining),
      versions: (entries) => readAnnouncementReceipts(scope, subject, entries),
    }),
  )
}

/** Marks only the displayed version of an announcement the recipient can still read. */
export function markAnnouncementRead(
  { subject }: Principal,
  target: AnnouncementReference & { version: number },
  db = adminFirestore(),
) {
  return firestoreUnitOfWork(db).run(async (scope) => {
    const repository = await readRepositorySummary(scope, target.repositoryId, subject)
    if (!repository || repository.ownerId !== target.ownerId)
      return { status: 'not-found' } as const
    return markVisibleAnnouncementRead(
      target.version,
      () =>
        manageAnnouncement(
          { ...target, action: 'read' },
          { canManage: false, archived: repository.archived },
          announcementStore(scope, target, repository.ownerGeneration),
        ),
      announcementReadReceipt(scope, subject, {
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
    const repository = await readRepositorySummary(scope, repositoryId, subject)
    if (!repository || repository.ownerId !== ownerId) return { status: 'not-found' } as const
    const page = await listNativeAnnouncements(
      scope,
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
