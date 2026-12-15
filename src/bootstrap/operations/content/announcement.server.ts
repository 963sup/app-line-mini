import { markCollaborationChange } from '../../../infrastructure/persistence/repository/firestore/collaboration-change.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import { matchesRequiredSubject } from '../../../core/authorization/expected-subject.ts'
import {
  canWriteAnnouncement,
  isPublishedAnnouncement,
  manageAnnouncement,
  readAnnouncementFeed,
} from '../../../contexts/content/contracts/application.ts'
import type {
  AnnouncementCommand,
  AnnouncementReference,
} from '../../../contexts/content/contracts/application.ts'
import {
  adminFirestore,
  withFirestoreTransactionScope,
} from '../../../infrastructure/index.server.ts'
import {
  announcementStore,
  listNativeAnnouncements,
} from '../../../infrastructure/persistence/content/firestore/announcement.server.ts'
import { markVisibleAnnouncementRead } from '../../../contexts/account/contracts/application.ts'
import { announcementReadReceipt } from '../../../infrastructure/persistence/repository/firestore/announcement-read.server.ts'
import { listMyAccountsForActor } from '../account/directory/list-my-accounts.server.ts'
import {
  readDirectRepositoryList,
  readRepositoryList,
  readRepositorySummary,
} from '../repository/collaboration.server.ts'

async function announcementInScope(
  db: Firestore,
  tx: Transaction,
  scope: TransactionScope,
  subject: string,
  command: AnnouncementCommand,
) {
  const repository = await readRepositorySummary(scope, command.repositoryId, subject)
  if (!repository || repository.ownerId !== command.ownerId) return { status: 'not-found' } as const
  const store = announcementStore(db, tx, command, repository.ownerGeneration)
  return manageAnnouncement(
    command,
    { canManage: repository.ownerAccess?.canManage === true, archived: repository.archived },
    {
      ...store,
      save(record) {
        store.save(record)
        markCollaborationChange(db, tx, command.repositoryId)
      },
    },
  )
}

export function performAnnouncement(
  { subject }: Principal,
  command: AnnouncementCommand,
  db = adminFirestore(),
) {
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, (scope) =>
      announcementInScope(db, tx, scope, subject, command),
    ),
  )
}

export function performAnnouncementFeed(
  { subject }: Principal,
  references: ReadonlyArray<AnnouncementReference>,
  db = adminFirestore(),
) {
  return db.runTransaction(
    (tx) =>
      withFirestoreTransactionScope(db, tx, async (scope) => ({
        status: 'ok' as const,
        entries: await readAnnouncementFeed(references, async (reference) => {
          const result = await announcementInScope(db, tx, scope, subject, {
            ...reference,
            action: 'read',
          })
          if (result.status === 'ok') return result.record
        }),
      })),
    { readOnly: true },
  )
}

/** Candidate discovery is followed by full source authorization inside the read snapshot. */
export async function performAnnouncementInbox(actor: Principal, db = adminFirestore()) {
  const { subject } = actor
  const [directory, direct] = await Promise.all([
    listMyAccountsForActor(actor, {}),
    readDirectRepositoryList(subject),
  ])
  if (directory.status !== 'ok') return directory
  const owned = await Promise.all(
    directory.accounts
      .filter((account) => account.kind !== 'Enterprise')
      .map((account) => readRepositoryList(account.id, subject)),
  )
  const repositories = new Set([...direct, ...owned.flat()].map(({ id }) => id))
  return db.runTransaction(
    (tx) =>
      withFirestoreTransactionScope(db, tx, async (scope) => {
        const sources = await Promise.all(
          [...repositories].map(async (repositoryId) => {
            const repository = await readRepositorySummary(scope, repositoryId, subject)
            if (!repository) return []
            const { ownerId, ownerGeneration, name: repositoryName } = repository
            const source = { ownerId, repositoryId, ownerGeneration }
            const records = []
            let cursor: string | undefined
            do {
              const page = await listNativeAnnouncements(db, tx, source, cursor)
              records.push(...page.records.filter(isPublishedAnnouncement))
              cursor = page.nextCursor ?? undefined
            } while (cursor)
            return Promise.all(
              records.map(async (record) => ({
                ownerId,
                repositoryId,
                id: record.id,
                record,
                repositoryName,
                read:
                  (await announcementReadReceipt(db, tx, subject, {
                    ...source,
                    id: record.id,
                  }).read()) === record.version,
              })),
            )
          }),
        )
        return {
          status: 'ok',
          announcements: sources
            .flat()
            .sort(
              (a, b) =>
                b.record.publishedAt - a.record.publishedAt ||
                a.repositoryId.localeCompare(b.repositoryId) ||
                a.id.localeCompare(b.id),
            ),
        } as const
      }),
    { readOnly: true },
  )
}

/** Marks only the displayed version of an announcement the recipient can still read. */
export function markAnnouncementRead(
  { subject }: Principal,
  target: AnnouncementReference & { version: number },
  db = adminFirestore(),
) {
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, async (scope) => {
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
    }),
  )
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
  return db.runTransaction(
    (tx) =>
      withFirestoreTransactionScope(db, tx, async (scope) => {
        const repository = await readRepositorySummary(scope, repositoryId, subject)
        if (!repository || repository.ownerId !== ownerId) return { status: 'not-found' } as const
        const page = await listNativeAnnouncements(
          db,
          tx,
          { ownerId, repositoryId, ownerGeneration: repository.ownerGeneration },
          cursor,
        )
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
      }),
    { readOnly: true },
  )
}
