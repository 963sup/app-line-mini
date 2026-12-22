/** @publicServerContract */
import { notificationSource } from '../../../contexts/communication/adapters/outbound/persistence/persistence-group-sources.adapter.ts'
import type { ResourceScope } from '../../../core/resource/resource-scope.core.ts'
import { stageIssueClosure } from '../../../contexts/communication/adapters/outbound/messaging/line/messaging-line-issue-closure.server.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { lineGroupBindingAccess } from '../account/account-line-group-bindings.server.ts'
import type { IssueClosed } from '../../../contexts/collaboration/contracts/repository-public.api.ts'
import type { LineGroupDelivery } from '../../../contexts/communication/contracts/notification-public.api.ts'
import { eligibleForGroupDelivery } from '../../../contexts/collaboration/contracts/repository-application.api.ts'
import { isOrganizationId } from '../../../contexts/governance/contracts/organization-public.api.ts'
import {
  mayDeliverLineGroupNotification,
  notifyLineGroupOfIssueClosure,
} from '../../../contexts/communication/contracts/notification-application.api.ts'
import { readRepositoryScopeState } from '../repository/repository-collaboration.server.ts'

import { lineMessage } from '../../../contexts/communication/adapters/outbound/messaging/line/messaging-locale.server.ts'
import { miniAppUrl } from '../../../infrastructure/integrations/line/mini-app/line-url.protocol.ts'
import { stageScopedPush } from '../../dependencies/line-messaging/firestore/line-messaging-queues.server.ts'
import { deliveryRetryKey } from '../../../infrastructure/integrations/line/messaging/delivery/line-retry-protocol.server.ts'

/** Saves the eligible closure notification in the event handler's transaction. */
export function enqueueGroupIssueClosure(scope: TransactionScope, event: IssueClosed) {
  return notifyLineGroupOfIssueClosure(event, deliverySources(scope), (notification) =>
    stageIssueClosure(notification, {
      miniAppUrl,
      lineMessage,
      deliveryRetryKey,
      stage: (key, request, guard) => stageScopedPush(scope, key, request, guard),
    }),
  )
}

export function mayDeliverLineGroup(scope: TransactionScope, input: LineGroupDelivery) {
  return mayDeliverLineGroupNotification(input, deliverySources(scope))
}

function deliverySources(scope: TransactionScope) {
  const store = lineGroupBindingAccess(scope)
  return {
    bindings: async (resource: ResourceScope) =>
      (await store.bindings(resource)).map(notificationSource),
    isPresent: store.isPresent,
    repository: async (id: string) => {
      const state = await readRepositoryScopeState(scope, id)
      return (
        state && {
          ownerId: state.ownerId,
          incarnation: state.incarnation,
          eligible: eligibleForGroupDelivery({
            ...state,
            organizationOwned: isOrganizationId(state.ownerId),
          }),
        }
      )
    },
  }
}
