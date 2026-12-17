import { applyTrialEvent, mayDeliverTrial } from '../../../contexts/iam/contracts/application.ts'
import { trialConfiguration } from '../../../infrastructure/integrations/line/messaging/config.server.ts'
import { firebaseServerEnvironment } from '../../../infrastructure/integrations/firebase-admin/environment.server.ts'
import type { adminFirestore } from '../../../infrastructure/index.server.ts'
import { firestoreUnitOfWork } from '../../../infrastructure/index.server.ts'
import { trialStore } from '../../../infrastructure/persistence/iam/firestore/review-trial.server.ts'
import {
  receiveTrialBatch,
  trialPush,
  verifyTrialDelivery,
} from '../../../infrastructure/integrations/line/messaging/messages/review-trial.server.ts'
import { stageScopedPush } from '../../../infrastructure/integrations/line/messaging/delivery/outbox.server.ts'
import { verifyRuntimeBotDestination } from '../../../infrastructure/integrations/line/messaging/runtime-client.server.ts'
import type { WebhookBatch } from '../../../adapters/in/line/payload.ts'

/** Signed private events only. Trial identities are scoped to this development channel. */
export async function handleTrial(
  batch: WebhookBatch,
  reply: (token: string, text: string) => Promise<void>,
) {
  return receiveTrialBatch(
    batch,
    trialConfiguration(firebaseServerEnvironment),
    verifyRuntimeBotDestination,
    (input, pair) =>
      firestoreUnitOfWork().run((scope) =>
        applyTrialEvent(pair, input, trialStore(scope, pair.key), (next) =>
          stageScopedPush(
            scope,
            input.id,
            trialPush(pair, next),
            'trial:' + pair.key + ':' + next.caseId + ':' + next.status,
          ),
        ),
      ),
    reply,
  )
}

/** Recheck the configured recipients and current case before a delayed push. */
export async function maySendTrial(
  db: ReturnType<typeof adminFirestore>,
  guard: string,
  to: string,
) {
  return verifyTrialDelivery(
    trialConfiguration(firebaseServerEnvironment),
    guard,
    (pair, caseId, status) =>
      mayDeliverTrial(pair, to, caseId, status, {
        unit: firestoreUnitOfWork(db),
        store: (scope) => trialStore(scope, pair.key),
      }),
    verifyRuntimeBotDestination,
  )
}
