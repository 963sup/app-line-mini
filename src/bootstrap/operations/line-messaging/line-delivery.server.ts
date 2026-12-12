import { resolveConversationDigest } from './conversation-digest.server.ts'
import { mayDeliverLineGroup } from '../notification/line-group-delivery.server.ts'
import type { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { readFirestoreSnapshot } from '../../../infrastructure/integrations/firebase/admin/firestore/unit-of-work.server.ts'
import { runtimeMessagingClient } from '../../../infrastructure/integrations/line/messaging/runtime-client.server.ts'
import {
  deliveryOutbox,
  processDelivery,
} from '../../../infrastructure/integrations/line/messaging/delivery/outbox.server.ts'

type Firestore = ReturnType<typeof adminFirestore>

export function sendLineDelivery(
  db: Firestore,
  connection: Parameters<typeof processDelivery>[1] = runtimeMessagingClient,
  clock = Date.now,
) {
  return processDelivery(
    deliveryOutbox(db),
    connection,
    clock,
    (guard, delivery) => {
      if (delivery.method !== 'pushMessage') return Promise.resolve(false)
      const [repositoryId, revision] = guard.split(':')
      return readFirestoreSnapshot(db, (scope) =>
        mayDeliverLineGroup(scope, { repositoryId, revision, groupId: delivery.request.to }),
      )
    },
    (job) => resolveConversationDigest(db, job, clock),
  )
}
