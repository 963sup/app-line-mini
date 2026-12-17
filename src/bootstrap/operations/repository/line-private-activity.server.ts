import type { TransactionScope } from '../../../core/transaction/scope.ts'
import type { CheckInOutEvent } from '../../../contexts/repository/contracts/index.ts'
import {
  firestoreTransaction,
  readFirestoreSnapshot,
} from '../../../infrastructure/index.server.ts'
import type { adminFirestore } from '../../../infrastructure/index.server.ts'
import { repositoryActivityAccess } from '../resource/human/access.server.ts'
import { readPrivateLineDestination } from '../../../infrastructure/persistence/account/firestore/line-identity.server.ts'
import { readActivityEvent } from '../../../infrastructure/persistence/repository/firestore/activity.server.ts'
import { deliveryOutbox } from '../../../infrastructure/integrations/line/messaging/delivery/outbox.server.ts'
import { deliveryRetryKey } from '../../../infrastructure/integrations/line/messaging/delivery/retry-protocol.server.ts'
import { miniAppUrl } from '../../../infrastructure/integrations/line/mini-app/url.ts'
import { runtimeMessagingClient } from '../../../infrastructure/integrations/line/messaging/runtime-client.server.ts'
import { isFirebaseUserEnabled } from '../../../infrastructure/integrations/firebase-admin/auth/identity.server.ts'

const prefix = 'private-activity:'
async function recipient(scope: TransactionScope, event: CheckInOutEvent) {
  if (
    !event.privateResult ||
    !/^[a-f0-9]{64}$/.test(event.id) ||
    !/^[a-f0-9]{64}$/.test(event.sessionId) ||
    !Number.isSafeInteger(event.privateResult.ownerGeneration) ||
    event.privateResult.ownerGeneration < 0 ||
    !Number.isSafeInteger(event.occurredAt)
  )
    return
  const access = await repositoryActivityAccess(
    firestoreTransaction(scope),
    event.repositoryId,
    event.actorId,
    event.ownerId,
  )
  if (!access || access.archived || access.ownerGeneration !== event.privateResult.ownerGeneration)
    return
  const binding = await readPrivateLineDestination(scope, event.actorId)
  if (!binding || binding.observedAt > event.occurredAt) return
  return binding
}

/** Source event and durable consumer task already share the business transaction. Only the
 * explicitly requested MINI App result, never group commands, may create one guarded push. */
export async function enqueuePrivateActivity(scope: TransactionScope, event: CheckInOutEvent) {
  const binding = await recipient(scope, event)
  if (!binding) return
  const { db, transaction } = firestoreTransaction(scope)
  const key = deliveryRetryKey(['private-activity', event.id])
  const guard = prefix + JSON.stringify([event.repositoryId, event.id, binding.observedAt])
  const url =
    miniAppUrl() +
    '/repositories/' +
    encodeURIComponent(event.ownerId) +
    '/' +
    event.repositoryId +
    '/actions/activity?session=' +
    event.sessionId
  deliveryOutbox(db).add(
    transaction,
    key,
    {
      method: 'pushMessage',
      request: {
        to: binding.to,
        messages: [
          {
            type: 'text',
            text:
              (event.type === 'activity.checked-in'
                ? '簽到成功 / Check-in confirmed'
                : '簽退成功 / Check-out confirmed') +
              '\n' +
              url,
          },
        ],
      },
    },
    Date.now(),
    guard,
  )
}

/** Recheck the original recipient, consent generation, active account and source at delivery. */
export async function maySendPrivateActivity(
  db: ReturnType<typeof adminFirestore>,
  guard: string,
  to: string,
) {
  if (!guard.startsWith(prefix)) return false
  let parts: unknown
  try {
    parts = JSON.parse(guard.slice(prefix.length))
  } catch {
    return false
  }
  if (!Array.isArray(parts) || parts.length !== 3) return false
  const [repositoryId, eventId, observedAt] = parts as Array<unknown>
  if (
    typeof repositoryId !== 'string' ||
    !/^[a-f0-9-]{36}$/i.test(repositoryId) ||
    typeof eventId !== 'string' ||
    !/^[a-f0-9]{64}$/.test(eventId) ||
    typeof observedAt !== 'number'
  )
    return false
  const delivery = await readFirestoreSnapshot(db, async (scope) => {
    const event = await readActivityEvent(scope, repositoryId, eventId)
    if (!event) return
    const binding = await recipient(scope, event)
    if (binding?.to !== to || binding.observedAt !== observedAt) return
    return { subject: event.actorId, destination: binding.destination }
  })
  return (
    !!delivery &&
    (await isFirebaseUserEnabled(delivery.subject)) &&
    (await runtimeMessagingClient().getBotInfo()).userId === delivery.destination
  )
}
