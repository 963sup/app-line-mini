import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import type { Principal } from '../../../core/identity/identity-principal.core.ts'
import {
  acknowledgeAnnouncement,
  discoverAnnouncementInbox,
  operateAnnouncement,
  readAnnouncementInbox,
  readAnnouncementList,
  readVisibleAnnouncementFeed,
} from '../../../contexts/collaboration/contracts/repository-application.api.ts'
import type {
  AnnouncementCommand,
  AnnouncementReference,
} from '../../../contexts/collaboration/contracts/repository-application.api.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import {
  announcementStore,
  listNativeAnnouncements,
  readNativeAnnouncements,
} from '../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-announcement.server.ts'
import { markVisibleAnnouncementRead } from '../../../contexts/communication/contracts/notification-application.api.ts'

import {
  announcementReadReceipt,
  readAnnouncementReceipts,
} from '../../../contexts/communication/adapters/outbound/persistence/notification/firestore/notification-announcement-read.server.ts'
import { listMyAccountsForActor } from '../account/directory/account-list-my-accounts.server.ts'
import {
  readDirectRepositoryList,
  readRepositoryList,
  readRepositorySummary,
} from '../repository/repository-collaboration.server.ts'

function announcementPorts(scope: TransactionScope, subject: string) {
  return {
    repository: (id: string) => readRepositorySummary(scope, id, subject),
    store: (target: AnnouncementReference, generation: number) =>
      announcementStore(scope, target, generation),
  }
}

export function performAnnouncement(
  { subject }: Principal,
  command: AnnouncementCommand,
  db = adminFirestore(),
) {
  return firestoreUnitOfWork(db).run((scope) =>
    operateAnnouncement(command, announcementPorts(scope, subject)),
  )
}

export function performAnnouncementFeed(
  { subject }: Principal,
  references: ReadonlyArray<AnnouncementReference>,
  db = adminFirestore(),
) {
  return readFirestoreSnapshot(db, (scope) =>
    readVisibleAnnouncementFeed(references, announcementPorts(scope, subject)),
  )
}

export function performAnnouncementInbox(actor: Principal, db = adminFirestore()) {
  const { subject } = actor
  return discoverAnnouncementInbox({
    directory: () => listMyAccountsForActor(actor, {}),
    direct: () => readDirectRepositoryList(subject),
    list: (ownerId) => readRepositoryList(ownerId, subject),
    read: (repositories) =>
      readFirestoreSnapshot(db, (scope) =>
        readAnnouncementInbox(repositories, {
          repository: (id) => readRepositorySummary(scope, id, subject),
          page: (source, remaining) => readNativeAnnouncements(scope, source, remaining),
          versions: (entries) => readAnnouncementReceipts(scope, subject, entries),
        }),
      ),
  })
}

/** Marks only the displayed version of an announcement the recipient can still read. */
export function markAnnouncementRead(
  { subject }: Principal,
  target: AnnouncementReference & { version: number },
  db = adminFirestore(),
) {
  return firestoreUnitOfWork(db).run((scope) =>
    acknowledgeAnnouncement(
      target,
      announcementPorts(scope, subject),
      (version, read, ownerGeneration) =>
        markVisibleAnnouncementRead(
          version,
          read,
          announcementReadReceipt(scope, subject, { ...target, ownerGeneration }),
        ),
    ),
  )
}

/** Lists published source announcements with write eligibility in one authorized snapshot. */
export function performAnnouncementList(
  { subject }: Principal,
  input: { ownerId: string; repositoryId: string; subject: string; cursor?: string },
  db = adminFirestore(),
) {
  return readAnnouncementList(subject, input, {
    snapshot: (work) => readFirestoreSnapshot(db, work),
    repository: (scope, id) => readRepositorySummary(scope, id, subject),
    page: listNativeAnnouncements,
  })
}
