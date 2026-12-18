import { conversationTransactions } from '../../dependencies/repository/firestore/conversation.server.ts'
import { maySendPrivateActivity } from '../repository/line-private-activity.server.ts'
import { maySendTrial } from './line-review.server.ts'
import { resolveConversationDigest } from './conversation-digest.server.ts'
import { mayDeliverLineGroup } from '../repository/line-group-delivery.server.ts'
import type { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { readFirestoreSnapshot } from '../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { runtimeMessagingClient } from '../../../infrastructure/integrations/line/messaging/runtime-client.server.ts'
import { deliveryOutbox } from '../../../infrastructure/persistence/messaging/line-outbox.server.ts'
import type {
  Delivery,
  DigestLocation,
} from '../../../infrastructure/persistence/messaging/line-outbox.server.ts'
import {
  checkLineDeliveryGuard,
  sendLinePush,
} from '../../../infrastructure/integrations/line/messaging/delivery/push.server.ts'
import { linePushFailure } from '../../../infrastructure/integrations/line/messaging/delivery/retry-protocol.server.ts'
import { createLineDeliveryProcessor } from '../../../adapters/out/messaging/line/line-delivery.server.ts'

/** Compose the queue worker with the runtime sender and its provider-specific receipt rules. */
export const processDelivery = createLineDeliveryProcessor<
  Parameters<typeof sendLinePush>[0],
  Delivery,
  DigestLocation
>(sendLinePush, linePushFailure)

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
    (guard, delivery) =>
      checkLineDeliveryGuard(guard, delivery, {
        activity: (key, to) => maySendPrivateActivity(db, key, to),
        trial: (key, to) => maySendTrial(db, key, to),
        group: (target) => readFirestoreSnapshot(db, (scope) => mayDeliverLineGroup(scope, target)),
      }),
    (job) => resolveConversationDigest(conversationTransactions(db), job, clock),
  )
}
