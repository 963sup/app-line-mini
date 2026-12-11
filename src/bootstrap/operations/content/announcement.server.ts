import type { Principal } from '../../../core/identity/principal.ts'
import {
  manageAnnouncement,
  type AnnouncementCommand,
} from '../../../contexts/content/contracts/application.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import { announcementStore } from '../../../infrastructure/persistence/content/firestore/announcement.server.ts'
import { readRepositorySummary } from '../repository/collaboration.server.ts'

export function performAnnouncement(
  { subject }: Principal,
  command: AnnouncementCommand,
  db = adminFirestore(),
) {
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, async (scope) => {
      const repository = await readRepositorySummary(scope, command.repositoryId, subject)
      if (!repository || repository.ownerId !== command.ownerId)
        return { status: 'not-found' } as const
      return manageAnnouncement(
        command,
        { canManage: repository.ownerAccess?.canManage === true, archived: repository.archived },
        announcementStore(db, tx, command, repository.ownerGeneration),
      )
    }),
  )
}
