/** @publicServerContract */
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { lineGroupBindingAccess } from '../interaction/line-group-bindings.server.ts'
import type { IssueClosed } from '../../../contexts/repository/contracts/index.ts'
import {
  mayDeliverLineGroupNotification,
  notifyLineGroupOfIssueClosure,
} from '../../../contexts/notification/contracts/application.ts'
import type { LineGroupDelivery } from '../../../contexts/notification/contracts/index.ts'
import { readRepositoryScopeState } from '../repository/collaboration.server.ts'
import { firestoreTransaction } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import { lineMessage } from '../../../infrastructure/integrations/line/messaging/messages/locale.ts'
import { miniAppUrl } from '../../../infrastructure/integrations/line/index.ts'
import {
  deliveryOutbox,
  deliveryRetryKey,
} from '../../../infrastructure/integrations/line/messaging/delivery/outbox.server.ts'

/** Saves the eligible closure notification in the event handler's transaction. */
export function enqueueGroupIssueClosure(scope: TransactionScope, event: IssueClosed) {
  const { db, transaction } = firestoreTransaction(scope)
  return notifyLineGroupOfIssueClosure(
    event,
    {
      ...lineGroupBindingAccess(scope),
      repository: (id) => readRepositoryScopeState(scope, id),
    },
    (notification) => {
      const path = [notification.ownerId, notification.repositoryId]
        .map(encodeURIComponent)
        .join('/')
      const url = miniAppUrl() + '/repositories/' + path + '/issues/' + notification.number
      const key = deliveryRetryKey([notification.eventId, notification.revision])
      deliveryOutbox(db).add(
        transaction,
        key,
        {
          method: 'pushMessage',
          request: {
            to: notification.groupId,
            messages: [
              {
                type: 'text',
                text:
                  lineMessage('zh-TW', 'line_issue_closed') +
                  '\n' +
                  lineMessage('en', 'line_issue_closed') +
                  '\n' +
                  url,
              },
            ],
          },
        },
        Date.now(),
        notification.repositoryId + ':' + notification.revision,
      )
    },
  )
}

export function mayDeliverLineGroup(scope: TransactionScope, input: LineGroupDelivery) {
  return mayDeliverLineGroupNotification(input, {
    ...lineGroupBindingAccess(scope),
    repository: (id) => readRepositoryScopeState(scope, id),
  })
}
