import {
  manageRepositoryGroupNotification,
  type ConversationInput,
  type LineBindingInput,
} from '../../../contexts/interaction/contracts/application.ts'
import {
  conversationTools,
  operateConversation,
  conversationReviewInbox,
} from './line-conversation.server.ts'
import { resolveLineResource } from './line-resource-scope.server.ts'
import {
  lineGroupBindingAccess,
  manageLineGroupBinding,
} from '../interaction/line-group-bindings.server.ts'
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
      return manageRepositoryGroupNotification(
        command.data,
        subject,
        target,
        lineGroupBindingAccess(scope),
        Date.now(),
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
