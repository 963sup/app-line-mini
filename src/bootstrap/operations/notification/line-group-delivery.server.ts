/** @publicServerContract */
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { lineGroupBindingAccess } from '../interaction/line-group-bindings.server.ts'
import type { IssueClosed } from '../../../contexts/repository/contracts/index.ts'
import {
  mayDeliverLineGroupNotification,
  notifyLineGroupOfIssueClosure,
  type GroupNotificationSources,
} from '../../../contexts/notification/contracts/application.ts'
import type {
  LineGroupClosure,
  LineGroupDelivery,
} from '../../../contexts/notification/contracts/index.ts'

export function notifyLineGroup(
  scope: TransactionScope,
  event: IssueClosed,
  repository: GroupNotificationSources['repository'],
  enqueue: (notification: LineGroupClosure) => void,
) {
  return notifyLineGroupOfIssueClosure(
    event,
    { ...lineGroupBindingAccess(scope), repository },
    enqueue,
  )
}

export function mayDeliverLineGroup(
  scope: TransactionScope,
  input: LineGroupDelivery,
  repository: GroupNotificationSources['repository'],
) {
  return mayDeliverLineGroupNotification(input, { ...lineGroupBindingAccess(scope), repository })
}
