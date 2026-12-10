import { createHash } from 'node:crypto'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import {
  dispatchLineGroup,
  authorizeBoundAttendance,
  type GroupBinding,
} from '../../../contexts/interaction/contracts/application.ts'
import { lineGroupReply } from '../../../infrastructure/integrations/line/messaging/group/group-reply.ts'
import { resolveLineCommand } from '../../../infrastructure/integrations/line/messaging/group/group-command.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import type { LineGroupMessage } from '../../../infrastructure/integrations/line/messaging/group/group-events.ts'
import { openInbox } from '../../../infrastructure/integrations/line/messaging/inbox/inbox.server.ts'
import { lineGroupBindings } from '../../../infrastructure/persistence/interaction/firestore/line-group-bindings.server.ts'
import { repositoryEventBus } from '../../events/repository-event-bus.server.ts'
import { principalForLineAccount } from '../account/principal.server.ts'
import { readRepositoryNotificationState } from '../repository/collaboration.server.ts'
import {
  authorizeRepositoryAttendance,
  recordRepositoryAttendance,
} from '../repository/activity.server.ts'

const groupOperations = {
  attendance: {
    async authorize(scope: TransactionScope, subject: string, binding: GroupBinding) {
      return authorizeBoundAttendance(binding, {
        repository: () => readRepositoryNotificationState(scope, binding.resource.id),
        attendance: () =>
          authorizeRepositoryAttendance(scope, binding.resource.id, subject, binding.ownerId),
      })
    },
    record: recordRepositoryAttendance,
  },
}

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
  const operation = groupOperations[command.capability]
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
  const digest = createHash('sha256')
    .update(JSON.stringify([destination, eventId]))
    .digest('hex')
  const requestId = [
    digest.slice(0, 8),
    digest.slice(8, 12),
    digest.slice(12, 16),
    digest.slice(16, 20),
    digest.slice(20, 32),
  ].join('-')

  const committed = await db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, async (scope) => {
      if (await bindings.hasInteraction(tx, destination, eventId)) return
      const outcome = subject
        ? await dispatchLineGroup(command, timestamp, {
            bindings: () => bindings.forGroup(groupId, tx),
            isPresent: (binding) => bindings.isPresent(binding, tx),
            authorize: (binding) => operation.authorize(scope, subject, binding),
            perform: ({ resource, ownerId }, access) =>
              operation.record(scope, access, events, subject, {
                ...(command.action === 'check-out'
                  ? { action: 'check-out' as const, requestedAt: timestamp }
                  : { action: 'check-in' as const }),
                repositoryId: resource.id,
                ownerId,
                requestId,
                location: null,
              }),
          })
        : { status: 'unauthenticated', resource: null }
      bindings.recordInteraction(tx, destination, {
        eventId,
        groupId,
        subject,
        resource: outcome.resource,
        capability: command.capability,
        action: command.action,
        result: outcome.status,
        occurredAt: timestamp,
      })
      const replyId = inbox.stageReply(
        tx,
        destination,
        eventId,
        replyToken,
        lineGroupReply(command, outcome),
        receivedAt,
      )
      return { replyId, event: 'event' in outcome ? outcome.event : undefined }
    }),
  )
  if (committed?.event) await events.dispatch(committed.event)
  return committed?.replyId
}
