import type { GroupReplyScope } from '../../../infrastructure/integrations/line/messaging/delivery/line-protocol.protocol.ts'
import { activeLineCapability } from '../../../contexts/communication/contracts/channel-public.api.ts'
import {
  authorizeBoundCheckIn,
  commitGroupCheckIn,
  resolveGroupActions,
  runGroupCheckIn,
} from '../../../contexts/communication/contracts/channel-application.api.ts'
import type { GroupAction } from '../../../contexts/communication/contracts/channel-public.api.ts'
import { readRepositoryWorkAccess } from '../repository/repository-collaboration.server.ts'
import { resolveLineResource } from './line-messaging-line-resource-scope.server.ts'
import { scopedConversation } from '../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-conversation.server.ts'
import {
  canReadMemberAnswer,
  conversationPermitted,
} from './line-messaging-line-conversation.server.ts'
import { humanRecords } from '../../../contexts/operations/adapters/outbound/persistence/workforce/firestore/workforce-human.server.ts'
import { readActivitySession } from '../../../contexts/operations/adapters/outbound/persistence/workforce/firestore/workforce-attendance.server.ts'
import { scopedGroupReceipt } from '../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-group-interaction.server.ts'
import { toggleHumanInterval } from '../../../contexts/operations/contracts/workforce-application.api.ts'
import { participationUrl } from '../../../infrastructure/integrations/line/mini-app/line-url.protocol.ts'
import {
  lineGroupReply,
  receiveCheckIn,
  resolveLineCommand,
} from '../../../contexts/communication/adapters/inbound/line/line-group-command.adapter.ts'
import type { UnitOfWork } from '../../../core/transaction/transaction-unit-of-work.core.ts'
import { firestoreUnitOfWork } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import type { LineGroupMessage } from '../../../contexts/communication/adapters/inbound/line/line-group-events.adapter.ts'
import { stageGroupReply } from '../../../infrastructure/persistence/messaging/messaging-line-inbox.server.ts'
import { lineGroupBindingAccess } from '../account/account-line-group-bindings.server.ts'
import { principalForLineAccount } from '../account/account-principal.server.ts'
import { repositoryActivityAccess } from '../workforce/workforce-access.server.ts'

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
              forGroup: bindings.forGroup,
              isPresent: bindings.isPresent,
              authorize: (id, ownerId, actor) =>
                repositoryActivityAccess(scope, id, actor, ownerId),
              break: (repositoryId, ownerId, access, actor, requestedAt) => {
                const target = {
                  repositoryId,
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
                    kind: 'break',
                    requestedAt,
                  },
                  receivedAt,
                )
              },
              record: (entry) => receipt.record(entry),
              stageReply: (outcome, revisions) => {
                if (!subject || !userId || !revisions.length) return
                return stageGroupReply(
                  scope,
                  destination,
                  eventId,
                  replyToken,
                  lineGroupReply(command, outcome, participationUrl),
                  receivedAt,
                  { groupId, userId, subject, occurredAt: timestamp, revisions },
                )
              },
            },
          )
        }),
    })
  })
}

export async function groupAccess({
  groupId,
  userId,
  timestamp,
  destination,
  text,
}: LineGroupMessage & { userId: string }) {
  const target = resolveLineCommand(text)?.target
  const actor = (await principalForLineAccount(userId))?.subject
  if (!actor) return new Set<GroupAction>()
  return firestoreUnitOfWork().run(async (scope) => {
    const store = lineGroupBindingAccess(scope)
    const rows = await store.forGroup(groupId)
    const conversation = scopedConversation(scope, destination, groupId)
    let current: ReturnType<typeof conversation.read> | undefined
    return resolveGroupActions({ groupId, timestamp, target }, rows, {
      present: store.isPresent,
      managed: async (resource) => {
        const resolved = await resolveLineResource(scope, resource, actor)
        return resolved.status === 'ok' ? resolved.target : undefined
      },
      work: (id) => readRepositoryWorkAccess(scope, id, actor),
      attendance: async (row) =>
        !!(await authorizeBoundCheckIn(row, () =>
          repositoryActivityAccess(scope, row.resource.id, actor, row.ownerId),
        )),
      conversation: async (row) => {
        const record = await (current ??= conversation.read())
        if (
          !record ||
          record.policy.resource.id !== row.resource.id ||
          record.policy.bindingRevision !== row.revision ||
          !(record.policy.startedAt <= timestamp) ||
          !(await conversationPermitted(scope, groupId, record))
        )
          return
        if (record.policy.subject === actor) return 'owner'
        return (await canReadMemberAnswer(scope, groupId, record, actor, userId))
          ? 'member'
          : 'manager-only'
      },
    })
  })
}

export async function mayReplyToGroup({
  userId,
  subject,
  groupId,
  occurredAt,
  revisions,
}: GroupReplyScope) {
  if (
    !subject ||
    !userId ||
    !revisions.length ||
    (await principalForLineAccount(userId))?.subject !== subject
  )
    return false
  return firestoreUnitOfWork().run(async (scope) => {
    const store = lineGroupBindingAccess(scope)
    let count = 0
    for (const row of await store.forGroup(groupId)) {
      if (
        row.groupId !== groupId ||
        row.resource.kind !== 'Repository' ||
        !row.revision ||
        !revisions.includes(row.revision) ||
        !activeLineCapability(row, 'check-in-out', occurredAt) ||
        !(await store.isPresent(row))
      )
        continue
      if (
        await authorizeBoundCheckIn(row, () =>
          repositoryActivityAccess(scope, row.resource.id, subject, row.ownerId),
        )
      )
        count++
    }
    return revisions.length === 1 ? count === 1 : count > 1
  })
}
