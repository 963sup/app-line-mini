import { humanRecords } from '../../../infrastructure/persistence/resource/firestore/human.server.ts'
import { readActivitySession } from '../../../infrastructure/persistence/repository/firestore/activity.server.ts'
import { attendanceSource } from '../../../adapters/out/persistence/group-sources.ts'
import { scopedGroupReceipt } from '../../../infrastructure/persistence/repository/firestore/group-check-in.server.ts'
import {
  authorizeBoundCheckIn,
  commitGroupCheckIn,
  runGroupCheckIn,
  toggleHumanInterval,
} from '../../../contexts/resource/contracts/application.ts'
import { lineGroupReply } from '../../../infrastructure/integrations/line/messaging/group/group-reply.ts'
import { receiveCheckIn } from '../../../adapters/in/line/group-command.ts'
import type { UnitOfWork } from '../../../core/transaction/unit-of-work.ts'
import { firestoreUnitOfWork } from '../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import type { LineGroupMessage } from '../../../adapters/in/line/group-events.ts'
import { stageGroupReply } from '../../../infrastructure/persistence/messaging/line-inbox.server.ts'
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
    work: UnitOfWork
    events: ReturnType<typeof repositoryEventBus>
  },
) {
  return receiveCheckIn(message.text, (command) => {
    const { identity, work, events } = ports ?? {
      identity: principalForLineAccount,
      work: firestoreUnitOfWork(),
      events: repositoryEventBus(),
    }
    const { destination, eventId, groupId, timestamp, userId, replyToken } = message
    return runGroupCheckIn(userId, {
      identity,
      now: Date.now,
      commit: (subject, receivedAt) =>
        work.run((scope) => {
          const receipt = scopedGroupReceipt(scope, destination, eventId)
          const bindings = lineGroupBindingAccess(scope)
          return commitGroupCheckIn(
            command,
            { eventId, groupId, subject, occurredAt: timestamp },
            {
              exists: () => receipt.exists(),
              bindings: async () => (await bindings.forGroup(groupId)).map(attendanceSource),
              isPresent: (binding) => bindings.isPresent(binding),
              authorize: (binding, actor) =>
                authorizeBoundCheckIn(binding, () =>
                  authorizeRepositoryCheckIn(scope, binding.resource.id, actor, binding.ownerId),
                ),
              perform: ({ resource, ownerId }, access, actor, intent) => {
                if (intent.action === 'break' || intent.action === 'movement') {
                  const target = {
                    repositoryId: resource.id,
                    ownerId,
                    expectedOwnerGeneration: access.ownerGeneration,
                  }
                  return toggleHumanInterval(
                    humanRecords(scope, target, (id) => readActivitySession(scope, target, id)),
                    actor,
                    access,
                    {
                      ...target,
                      requestId: receipt.requestId,
                      kind: intent.action,
                      requestedAt: intent.requestedAt,
                    },
                    receivedAt,
                  )
                }
                return recordRepositoryCheckIn(scope, access, events, actor, {
                  ...intent,
                  repositoryId: resource.id,
                  ownerId,
                  requestId: receipt.requestId,
                  location: null,
                })
              },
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
  })
}
