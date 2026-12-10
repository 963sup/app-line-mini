import { resolveConversationDigest } from './conversation-digest.server.ts'
import { mayDeliverLineGroup } from '../notification/line-group-delivery.server.ts'
import { readRepositoryNotificationState } from '../repository/collaboration.server.ts'
import type { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import { botClient } from '../../../infrastructure/integrations/line/messaging/client.server.ts'
import {
  deliveryOutbox,
  processDelivery,
} from '../../../infrastructure/integrations/line/messaging/delivery/outbox.server.ts'

type Firestore = ReturnType<typeof adminFirestore>

export function sendLineDelivery(
  db: Firestore,
  connection: Parameters<typeof processDelivery>[1] = botClient,
  clock = Date.now,
) {
  return processDelivery(
    deliveryOutbox(db),
    connection,
    clock(),
    (guard, delivery) => {
      if (delivery.method !== 'pushMessage') return Promise.resolve(false)
      const [repositoryId, revision] = guard.split(':')
      return db.runTransaction(
        (tx) =>
          withFirestoreTransactionScope(db, tx, (scope) =>
            mayDeliverLineGroup(
              scope,
              { repositoryId, revision, groupId: delivery.request.to },
              (id) => readRepositoryNotificationState(scope, id),
            ),
          ),
        { readOnly: true },
      )
    },
    (job) => resolveConversationDigest(db, job, clock),
  )
}
