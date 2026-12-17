import { maySendPrivateActivity } from '../repository/line-private-activity.server.ts'
import { maySendTrial } from './line-review.server.ts'
import { resolveConversationDigest } from './conversation-digest.server.ts'
import { mayDeliverLineGroup } from '../repository/line-group-delivery.server.ts'
import type { adminFirestore } from '../../../infrastructure/index.server.ts'
import { readFirestoreSnapshot } from '../../../infrastructure/index.server.ts'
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
      if (guard.startsWith('private-activity:'))
        return maySendPrivateActivity(db, guard, delivery.request.to)
      if (guard.startsWith('trial:') && guard.split(':').length === 4)
        return maySendTrial(db, guard, delivery.request.to)
      const [repositoryId, revision] = guard.split(':')
      return readFirestoreSnapshot(db, (scope) =>
        mayDeliverLineGroup(scope, { repositoryId, revision, groupId: delivery.request.to }),
      )
    },
    (job) => resolveConversationDigest(db, job, clock),
  )
}
