/** @publicServerContract */
import { repositoryPath } from '../../../contexts/repository/contracts/index.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { lineGroupBindingAccess } from '../account/line-group-bindings.server.ts'
import type {
  IssueClosed,
  LineGroupDelivery,
} from '../../../contexts/repository/contracts/index.ts'
import {
  mayDeliverLineGroupNotification,
  notifyLineGroupOfIssueClosure,
} from '../../../contexts/repository/contracts/application.ts'
import { readRepositoryScopeState } from './collaboration.server.ts'

import { lineMessage } from '../../../infrastructure/integrations/line/messaging/messages/locale.ts'
import { miniAppUrl } from '../../../infrastructure/integrations/line/mini-app/url.ts'
import { stageScopedPush } from '../../../infrastructure/integrations/line/messaging/delivery/outbox.server.ts'
import { deliveryRetryKey } from '../../../infrastructure/integrations/line/messaging/delivery/retry-protocol.server.ts'

/** Saves the eligible closure notification in the event handler's transaction. */
export function enqueueGroupIssueClosure(scope: TransactionScope, event: IssueClosed) {
  return notifyLineGroupOfIssueClosure(
    event,
    {
      ...lineGroupBindingAccess(scope),
      repository: (id) => readRepositoryScopeState(scope, id),
    },
    (notification) => {
      const url = miniAppUrl() + repositoryPath(notification) + '/issues/' + notification.number
      const key = deliveryRetryKey([notification.eventId, notification.revision])
      stageScopedPush(
        scope,
        key,
        {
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
