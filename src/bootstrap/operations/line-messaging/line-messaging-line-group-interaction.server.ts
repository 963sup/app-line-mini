import type { GroupReplyScope } from '../../../infrastructure/integrations/line/messaging/delivery/line-protocol.protocol.ts'
import { activeLineCapability } from '../../../contexts/communication/contracts/channel-public.api.ts'
import { resolveGroupActions } from '../../../contexts/communication/contracts/channel-application.api.ts'
import type { GroupAction } from '../../../contexts/communication/contracts/channel-application.api.ts'
import { readRepositoryWorkAccess } from '../repository/repository-collaboration.server.ts'
import { resolveLineResource } from './line-messaging-line-resource-scope.server.ts'
import { scopedConversation } from '../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-conversation.server.ts'
import {
  canReadMemberAnswer,
  conversationPermitted,
} from './line-messaging-line-conversation.server.ts'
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
import {
  receiveCheckIn,
  resolveLineCommand,
} from '../../../contexts/communication/adapters/inbound/line/line-group-command.adapter.ts'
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
          const revisions = new Map<string, string>()
          const authorized: Array<string> = []
          return commitGroupCheckIn(
            command,
            { eventId, groupId, subject, occurredAt: timestamp },
            {
              exists: () => receipt.exists(),
              bindings: async () =>
                (await bindings.forGroup(groupId)).map((row) => {
                  if (row.resource.kind === 'Repository')
                    revisions.set(row.resource.id, row.revision)
                  return attendanceSource(row)
                }),
              isPresent: (binding) => bindings.isPresent(binding),
              authorize: async (binding, actor) => {
                const access = await authorizeBoundCheckIn(binding, () =>
                  authorizeRepositoryCheckIn(scope, binding.resource.id, actor, binding.ownerId),
                )
                const revision = revisions.get(binding.resource.id)
                if (!access || !revision) return
                authorized.push(revision)
                return access
              },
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
              stageReply: (outcome) => {
                if (!subject || !userId || !authorized.length) return
                return stageGroupReply(
                  scope,
                  destination,
                  eventId,
                  replyToken,
                  lineGroupReply(command, outcome),
                  receivedAt,
                  { groupId, userId, subject, occurredAt: timestamp, revisions: authorized },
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
          authorizeRepositoryCheckIn(scope, row.resource.id, actor, row.ownerId),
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
          authorizeRepositoryCheckIn(scope, row.resource.id, subject, row.ownerId),
        )
      )
        count++
    }
    return revisions.length === 1 ? count === 1 : count > 1
  })
}
