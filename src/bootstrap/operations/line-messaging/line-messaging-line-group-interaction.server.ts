import { humanRecords } from '../../../contexts/operations/adapters/outbound/persistence/workforce/firestore/workforce-human.server.ts'
import { readActivitySession } from '../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-activity.server.ts'
import { attendanceSource } from '../../../contexts/communication/adapters/outbound/persistence/persistence-group-sources.adapter.ts'
import { scopedGroupReceipt } from '../../../contexts/operations/adapters/outbound/persistence/workforce/firestore/workforce-group-check-in.server.ts'
import {
  authorizeBoundCheckIn,
  commitGroupCheckIn,
  runGroupCheckIn,
  toggleHumanInterval,
} from '../../../contexts/operations/contracts/workforce-application.api.ts'
import { lineGroupReply } from '../../../infrastructure/integrations/line/messaging/group/line-group-reply.protocol.ts'
import { receiveCheckIn } from '../../../contexts/communication/adapters/inbound/line/line-group-command.adapter.ts'
import type { UnitOfWork } from '../../../core/transaction/transaction-unit-of-work.core.ts'
import { firestoreUnitOfWork } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import type { LineGroupMessage } from '../../../contexts/communication/adapters/inbound/line/line-group-events.adapter.ts'
import { stageGroupReply } from '../../../infrastructure/persistence/messaging/messaging-line-inbox.server.ts'
import { lineGroupBindingAccess } from '../account/account-line-group-bindings.server.ts'
import { principalForLineAccount } from '../account/account-principal.server.ts'
import { authorizeRepositoryCheckIn } from '../repository/repository-activity.server.ts'

export async function handleLineGroupInteraction(
  message: LineGroupMessage,
  ports?: {
    identity: typeof principalForLineAccount
    work: UnitOfWork
  },
) {
  return receiveCheckIn(message.text, (command) => {
    const { identity, work } = ports ?? {
      identity: principalForLineAccount,
      work: firestoreUnitOfWork(),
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
    })
  })
}
