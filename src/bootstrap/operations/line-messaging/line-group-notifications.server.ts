import type {
  ConversationInput,
  LineBindingInput,
} from '../../../contexts/interaction/contracts/application.ts'
import {
  conversationTools,
  operateConversation,
  conversationReviewInbox,
} from './line-conversation.server.ts'
import { resolveLineResource } from './line-resource-scope.server.ts'
import { manageLineGroupBinding } from '../interaction/line-group-bindings.server.ts'
import { notifyLineGroup } from '../notification/line-group-delivery.server.ts'
import type { IssueClosed } from '../../../contexts/repository/contracts/index.ts'
import { readRepositoryNotificationState } from '../repository/collaboration.server.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { miniAppUrl } from '../../../infrastructure/integrations/line/index.ts'
import {
  deliveryOutbox,
  deliveryRetryKey,
} from '../../../infrastructure/integrations/line/messaging/delivery/outbox.server.ts'
import {
  firestoreTransaction,
  withFirestoreTransactionScope,
} from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'

/** 在已驗證的操作者範圍內組裝查詢及寫入。兩種群組設定格式共用綁定交易。 */
export async function operateGroupSettings(
  subject: string,
  command:
    | { kind: 'tools'; includeDigestGroups: boolean }
    | { kind: 'reviews' }
    | { kind: 'conversation'; data: ConversationInput }
    | { kind: 'scoped'; data: LineBindingInput }
    | { kind: 'legacy'; data: { repositoryId: string; action: string; groupId?: string } },
) {
  if (command.kind === 'tools')
    return conversationTools(subject, adminFirestore(), command.includeDigestGroups)
  if (command.kind === 'reviews') return conversationReviewInbox(subject)
  if (command.kind === 'conversation') return operateConversation(subject, command.data)
  const db = adminFirestore()
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, async (scope) => {
      const resource =
        command.kind === 'scoped'
          ? command.data.resource
          : { kind: 'Repository' as const, id: command.data.repositoryId }
      const resolved = await resolveLineResource(scope, resource, subject)
      if (resolved.status !== 'ok') return resolved
      const { target } = resolved
      if (command.kind === 'scoped')
        return manageLineGroupBinding(scope, command.data, subject, target)
      const legacy = command.data

      // Preserve the published notification settings payload on the same binding store.
      if (!target.ownerId.startsWith('organization:')) return { status: 'not-found' }
      const settings = await manageLineGroupBinding(
        scope,
        { action: 'inspect', resource },
        subject,
        target,
      )
      const binding =
        settings.status === 'ok' &&
        settings.bindings?.find(
          (row) =>
            row.state === 'active' && row.present && row.capabilities.includes('issue-closed'),
        )
      const eligible = target.allowed.includes('issue-closed')
      if (legacy.action === 'inspect')
        return {
          status: 'ok',
          eligible,
          state: binding ? 'active' : 'unbound',
          ...(binding && { groupId: binding.groupId }),
        }
      if (legacy.action === 'remove')
        return binding
          ? manageLineGroupBinding(
              scope,
              { action: 'remove', resource, groupId: binding.groupId },
              subject,
              target,
            )
          : { status: 'ok' }
      if (legacy.action !== 'bind' || !legacy.groupId || !/^C[0-9a-f]{32}$/i.test(legacy.groupId))
        return { status: 'invalid' }
      if (binding) return { status: 'conflict' }
      return manageLineGroupBinding(
        scope,
        { action: 'bind', resource, groupId: legacy.groupId },
        subject,
        target,
        'issue-closed',
      )
    }),
  )
}

export function enqueueGroupIssueClosure(scope: TransactionScope, event: IssueClosed) {
  const { db, transaction: tx } = firestoreTransaction(scope)
  return notifyLineGroup(
    scope,
    event,
    (id) => readRepositoryNotificationState(scope, id),
    (notification) => {
      const path = [notification.ownerId, notification.repositoryId]
        .map(encodeURIComponent)
        .join('/')
      const url = miniAppUrl() + '/repositories/' + path + '/issues/' + notification.number
      const key = deliveryRetryKey([notification.eventId, notification.revision])
      deliveryOutbox(db).add(
        tx,
        key,
        {
          method: 'pushMessage',
          request: {
            to: notification.groupId,
            messages: [{ type: 'text', text: 'Issue 已關閉\n' + url }],
          },
        },
        Date.now(),
        notification.repositoryId + ':' + notification.revision,
      )
    },
  )
}
