import { isTrialParticipant } from '../../../contexts/governance/contracts/organization-public.api.ts'
import {
  applyTrialEvent,
  mayDeliverTrial,
} from '../../../contexts/governance/contracts/organization-application.api.ts'
import { firebaseServerEnvironment } from '../../../infrastructure/integrations/firebase-admin/firebase-admin-environment.server.ts'
import type { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreUnitOfWork } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { trialStore } from '../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-review-trial.server.ts'
import {
  receiveTrialBatch,
  trialConfiguration,
  trialEvent,
  trialPush,
  verifyTrialDelivery,
} from '../../../infrastructure/integrations/line/messaging/messages/line-review-trial.server.ts'
import { stageScopedPush } from '../../../infrastructure/persistence/messaging/messaging-line-outbox.server.ts'
import { verifyRuntimeBotDestination } from '../../../infrastructure/integrations/line/messaging/line-runtime-client.server.ts'
import type { WebhookBatch } from '../../../contexts/communication/adapters/inbound/line/line-payload.adapter.ts'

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

export function isTrialMessage(destination: string, event: Record<string, unknown>) {
  const input = trialEvent(destination, event)
  if (!input) return false
  const pair = trialConfiguration(firebaseServerEnvironment)
  return !!pair && pair.bot === destination && isTrialParticipant(pair, input.sender)
}
