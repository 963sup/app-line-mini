import { groupCheckInReceipt } from '../../../infrastructure/persistence/repository/firestore/group-check-in.server.ts'
import {
  commitGroupCheckIn,
  authorizeBoundCheckIn,
} from '../../../contexts/repository/contracts/application.ts'
import { lineGroupReply } from '../../../infrastructure/integrations/line/messaging/group/group-reply.ts'
import { resolveLineCommand } from '../../../infrastructure/integrations/line/messaging/group/group-command.ts'
import {
  adminFirestore,
  firestoreTransaction,
  firestoreUnitOfWork,
} from '../../../infrastructure/index.server.ts'
import type { LineGroupMessage } from '../../../infrastructure/integrations/line/messaging/group/group-events.ts'
import { openInbox } from '../../../infrastructure/integrations/line/messaging/inbox/inbox.server.ts'
import { lineGroupBindings } from '../../../infrastructure/persistence/account/firestore/line-group-bindings.server.ts'
import { repositoryEventBus } from '../../events/repository-event-bus.server.ts'
import { principalForLineAccount } from '../account/principal.server.ts'
import {
  authorizeRepositoryCheckIn,
  recordRepositoryCheckIn,
} from '../repository/activity.server.ts'

export async function handleLineGroupInteraction(
  message: LineGroupMessage,
  ports?: {
    identity: typeof principalForLineAccount
    db: ReturnType<typeof adminFirestore>
    events: ReturnType<typeof repositoryEventBus>
  },
) {
  const command = resolveLineCommand(message.text)
  if (!command) return
  const { identity, db, events } = ports ?? {
    identity: principalForLineAccount,
    db: adminFirestore(),
    events: repositoryEventBus(),
  }
  const { destination, eventId, groupId, timestamp, userId, replyToken } = message
  const principal = userId ? await identity(userId) : undefined
  const subject = principal?.subject ?? null
  const bindings = lineGroupBindings(db)
  const inbox = openInbox(db)
  const receivedAt = Date.now()
  const receipt = groupCheckInReceipt(db, destination, eventId)
  const digest = receipt.id
  const requestId = [
    digest.slice(0, 8),
    digest.slice(8, 12),
    digest.slice(12, 16),
    digest.slice(16, 20),
    digest.slice(20, 32),
  ].join('-')

  const committed = await firestoreUnitOfWork(db).run((scope) => {
    const { transaction: tx } = firestoreTransaction(scope)
    return commitGroupCheckIn(
      command,
      { eventId, groupId, subject, occurredAt: timestamp },
      {
        exists: () => receipt.exists(tx),
        bindings: () => bindings.forGroup(groupId, tx),
        isPresent: (binding) => bindings.isPresent(binding, tx),
        authorize: (binding) =>
          authorizeBoundCheckIn(binding, () =>
            authorizeRepositoryCheckIn(scope, binding.resource.id, subject!, binding.ownerId),
          ),
        perform: ({ resource, ownerId }, access) =>
          recordRepositoryCheckIn(scope, access, events, subject!, {
            ...(command.action === 'check-out'
              ? { action: 'check-out' as const, requestedAt: timestamp }
              : { action: 'check-in' as const }),
            repositoryId: resource.id,
            ownerId,
            requestId,
            location: null,
          }),
        record: (entry) => receipt.record(tx, entry),
        stageReply: (outcome) =>
          inbox.stageReply(
            tx,
            destination,
            eventId,
            replyToken,
            lineGroupReply(command, outcome),
            receivedAt,
          ),
      },
    )
  })
  if (committed?.event) await events.dispatch(committed.event)
  return committed?.replyId
}
