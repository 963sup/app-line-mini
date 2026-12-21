import { manageWatch } from '../../../../contexts/communication/contracts/notification-application.api.ts'

import type { WatchChange } from '../../../../contexts/communication/contracts/notification-application.api.ts'
import {
  readWatch,
  saveWatch,
} from '../../../../contexts/communication/adapters/outbound/persistence/notification/firestore/notification-subscription.server.ts'
import type { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreUnitOfWork } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { readRepositorySummary } from '../../../operations/repository/repository-collaboration.server.ts'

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
    },
    subject,
    repositoryId,
    change,
    Date.now(),
  )
}
