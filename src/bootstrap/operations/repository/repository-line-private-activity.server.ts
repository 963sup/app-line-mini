import { chatLinks } from '../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-chat-link.server.ts'
import { routeActivity } from '../../../contexts/communication/adapters/outbound/messaging/messaging-activity.adapter.ts'
import { queueTelegramActivity } from '../../../infrastructure/persistence/messaging/messaging-telegram-activity.server.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import type { CheckInOutEvent } from '../../../contexts/collaboration/contracts/repository-public.api.ts'
import { readFirestoreSnapshot } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import type { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { repositoryActivityAccess } from '../resource/human/resource-access.server.ts'
import {
  readActivityDestination,
  readPrivateLineDestination,
} from '../../../contexts/governance/adapters/outbound/persistence/iam/firestore/iam-line-identity.server.ts'
import { readActivityEvent } from '../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-activity.server.ts'
import { stageScopedPush } from '../../../infrastructure/persistence/messaging/messaging-line-outbox.server.ts'
import { deliveryRetryKey } from '../../../infrastructure/integrations/line/messaging/delivery/line-retry-protocol.server.ts'
import { miniAppUrl } from '../../../infrastructure/integrations/line/mini-app/line-url.protocol.ts'
import { runtimeMessagingClient } from '../../../infrastructure/integrations/line/messaging/line-runtime-client.server.ts'
import { isFirebaseUserEnabled } from '../../../infrastructure/integrations/firebase-admin/auth/firebase-admin-identity.server.ts'

import {
  authorizePrivateActivity,
  stagePrivateActivityResult,
} from '../../../contexts/collaboration/contracts/repository-application.api.ts'
import {
  decodePrivateActivityGuard,
  privateActivityPush,
} from '../../../contexts/collaboration/adapters/outbound/messaging/line/messaging-line-private-activity.server.ts'

const sources = {
  access: repositoryActivityAccess,
  destination: readPrivateLineDestination.bind(null, chatLinks),
}

export function enqueuePrivateActivity(scope: TransactionScope, event: CheckInOutEvent) {
  return stagePrivateActivityResult(
    scope,
    event,
    { ...sources, destination: readActivityDestination.bind(null, chatLinks) },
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
    ...sources,
    snapshot: (read) => readFirestoreSnapshot(db, read),
    event: readActivityEvent,
    enabled: isFirebaseUserEnabled,
    bot: async () => (await runtimeMessagingClient().getBotInfo()).userId,
  })
}
