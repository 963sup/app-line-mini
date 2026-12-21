import { chatLinks } from '../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-chat-link.server.ts'
import { routeActivity } from '../../../contexts/communication/adapters/outbound/messaging/messaging-activity.adapter.ts'
import { queueTelegramActivity } from '../../../infrastructure/persistence/messaging/messaging-telegram-activity.server.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import type { CheckInOutEvent } from '../../../contexts/operations/contracts/workforce-public.api.ts'
import { readFirestoreSnapshot } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import type { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { repositoryActivityAccess } from './workforce-access.server.ts'
import {
  readActivityDestination,
  readPrivateLineDestination,
} from '../../../contexts/governance/adapters/outbound/persistence/iam/firestore/iam-line-identity.server.ts'
import { readActivityEvent } from '../../../contexts/operations/adapters/outbound/persistence/workforce/firestore/workforce-attendance.server.ts'
import { stageScopedPush } from '../../../infrastructure/persistence/messaging/messaging-line-outbox.server.ts'
import { deliveryRetryKey } from '../../../infrastructure/integrations/line/messaging/delivery/line-retry-protocol.server.ts'
import { miniAppUrl } from '../../../infrastructure/integrations/line/mini-app/line-url.protocol.ts'
import { runtimeMessagingClient } from '../../../infrastructure/integrations/line/messaging/line-runtime-client.server.ts'
import { isFirebaseUserEnabled } from '../../../infrastructure/integrations/firebase-admin/auth/firebase-admin-identity.server.ts'

import {
  authorizePrivateActivity,
  stagePrivateActivityResult,
} from '../../../contexts/operations/contracts/workforce-application.api.ts'
import {
  decodePrivateActivityGuard,
  privateActivityPush,
} from '../../../contexts/operations/adapters/outbound/messaging/line/messaging-line-private-activity.server.ts'

export function enqueuePrivateActivity(scope: TransactionScope, event: CheckInOutEvent) {
  return stagePrivateActivityResult(
    scope,
    event,
    {
      access: repositoryActivityAccess,
      destination: readActivityDestination.bind(null, chatLinks),
    },
    (binding) =>
      routeActivity(event, binding, {
        telegram: (job) => queueTelegramActivity(scope, job),
        line: () =>
          privateActivityPush(event, binding, {
            miniAppUrl,
            deliveryRetryKey,
            stage: (key, request, guard) => stageScopedPush(scope, key, request, guard),
          }),
      }),
  )
}

export function maySendPrivateActivity(
  db: ReturnType<typeof adminFirestore>,
  guard: string,
  to: string,
) {
  return authorizePrivateActivity(decodePrivateActivityGuard(guard), to, {
    access: repositoryActivityAccess,
    destination: readPrivateLineDestination.bind(null, chatLinks),
    snapshot: (read) => readFirestoreSnapshot(db, read),
    event: readActivityEvent,
    enabled: isFirebaseUserEnabled,
    bot: async () => (await runtimeMessagingClient().getBotInfo()).userId,
  })
}
