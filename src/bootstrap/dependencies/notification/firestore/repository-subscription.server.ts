import {
  manageWatch,
  type WatchChange,
} from '../../../../contexts/notification/contracts/application.ts'
import {
  readWatch,
  saveWatch,
} from '../../../../infrastructure/persistence/notification/firestore/repository-subscription.server.ts'
import { firestoreUnitOfWork } from '../../../../infrastructure/integrations/firebase/admin/firestore/unit-of-work.server.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import {
  readRepositorySummary,
  readRecentClosures,
} from '../../../operations/repository/collaboration.server.ts'

export function repositorySubscription(
  db: ReturnType<typeof adminFirestore>,
  subject: string,
  repositoryId: string,
  change?: WatchChange,
) {
  return manageWatch(
    {
      unitOfWork: firestoreUnitOfWork(db),
      canRead: async (scope, id, actor) => Boolean(await readRepositorySummary(scope, id, actor)),
      read: readWatch,
      save: saveWatch,
      recentClosures: readRecentClosures,
    },
    subject,
    repositoryId,
    change,
    Date.now(),
  )
}
