import { scopedGroupReceipt } from '../../../infrastructure/persistence/repository/firestore/group-check-in.server.ts'
import {
  authorizeBoundCheckIn,
  commitGroupCheckIn,
  runGroupCheckIn,
} from '../../../contexts/resource/contracts/application.ts'
import { lineGroupReply } from '../../../infrastructure/integrations/line/messaging/group/group-reply.ts'
import { resolveLineCommand } from '../../../adapters/in/line/group-command.ts'
import { adminFirestore, firestoreUnitOfWork } from '../../../infrastructure/index.server.ts'
import type { LineGroupMessage } from '../../../adapters/in/line/group-events.ts'
import { stageGroupReply } from '../../../infrastructure/integrations/line/messaging/inbox/inbox.server.ts'
import { lineGroupBindingAccess } from '../account/line-group-bindings.server.ts'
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
  return runGroupCheckIn(userId, {
    identity,
    now: Date.now,
    commit: (subject, receivedAt) =>
      firestoreUnitOfWork(db).run((scope) => {
        const receipt = scopedGroupReceipt(scope, destination, eventId)
        const bindings = lineGroupBindingAccess(scope)
        return commitGroupCheckIn(
          command,
          { eventId, groupId, subject, occurredAt: timestamp },
          {
            exists: () => receipt.exists(),
            bindings: () => bindings.forGroup(groupId),
            isPresent: (binding) => bindings.isPresent(binding),
            authorize: (binding, actor) =>
              authorizeBoundCheckIn(binding, () =>
                authorizeRepositoryCheckIn(scope, binding.resource.id, actor, binding.ownerId),
              ),
            perform: ({ resource, ownerId }, access, actor, intent) =>
              recordRepositoryCheckIn(scope, access, events, actor, {
                ...intent,
                repositoryId: resource.id,
                ownerId,
                requestId: receipt.requestId,
                location: null,
              }),
            record: (entry) => receipt.record(entry),
            stageReply: (outcome) =>
              stageGroupReply(
                scope,
                destination,
                eventId,
                replyToken,
                lineGroupReply(command, outcome),
                receivedAt,
              ),
          },
        )
      }),
    dispatch: (event) => events.dispatch(event),
  })
}
