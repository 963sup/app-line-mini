import { routeActivity } from '../../../adapters/out/messaging/activity.ts'
import { queueTelegramActivity } from '../../../infrastructure/persistence/messaging/telegram-activity.server.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import type { CheckInOutEvent } from '../../../contexts/collaboration/contracts/repository-public.api.ts'
import { readFirestoreSnapshot } from '../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import type { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { repositoryActivityAccess } from '../resource/human/access.server.ts'
import {
  readActivityDestination,
  readPrivateLineDestination,
} from '../../../infrastructure/persistence/iam/firestore/line-identity.server.ts'
import { readActivityEvent } from '../../../infrastructure/persistence/repository/firestore/activity.server.ts'
import { stageScopedPush } from '../../../infrastructure/persistence/messaging/line-outbox.server.ts'
import { deliveryRetryKey } from '../../../infrastructure/integrations/line/messaging/delivery/retry-protocol.server.ts'
import { miniAppUrl } from '../../../infrastructure/integrations/line/mini-app/url.ts'
import { runtimeMessagingClient } from '../../../infrastructure/integrations/line/messaging/runtime-client.server.ts'
import { isFirebaseUserEnabled } from '../../../infrastructure/integrations/firebase-admin/auth/identity.server.ts'

import {
  authorizePrivateActivity,
  stagePrivateActivityResult,
} from '../../../contexts/collaboration/contracts/repository-application.api.ts'
import {
  decodePrivateActivityGuard,
  privateActivityPush,
} from '../../../adapters/out/messaging/line/line-private-activity.server.ts'

const sources = { access: repositoryActivityAccess, destination: readPrivateLineDestination }

export function enqueuePrivateActivity(scope: TransactionScope, event: CheckInOutEvent) {
  return stagePrivateActivityResult(
    scope,
    event,
    { ...sources, destination: readActivityDestination },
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
