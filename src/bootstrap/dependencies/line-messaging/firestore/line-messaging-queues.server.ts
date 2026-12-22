import { createInbox } from '../../../../infrastructure/persistence/messaging/messaging-line-inbox.server.ts'
import { createDeliveryOutbox } from '../../../../infrastructure/persistence/messaging/messaging-line-outbox.server.ts'
import type {
  Delivery,
  GroupReplyScope,
  LineMessage,
  PushRequest,
} from '../../../../infrastructure/integrations/line/messaging/delivery/line-protocol.protocol.ts'
import type { CommandJob } from '../../../../infrastructure/integrations/line/messaging/events/line-events.protocol.ts'
import {
  deliveryRetryKey,
  lineRetryKeyLifetimeMs,
  lineRetryWindowMs,
} from '../../../../infrastructure/integrations/line/messaging/delivery/line-retry-protocol.server.ts'
import type { TransactionScope } from '../../../../core/transaction/transaction-scope.core.ts'

export type { Delivery }
export type { DigestLocation } from '../../../../infrastructure/persistence/messaging/messaging-line-outbox.server.ts'

const { deliveryOutbox, stage } = createDeliveryOutbox<Delivery>({
  deliveryRetryKey,
  lineRetryWindowMs,
  lineRetryKeyLifetimeMs,
})
export { deliveryOutbox }
function reply(text: string) {
  return { type: 'text', text } as const
}
export const { openInbox, stageGroupReply } = createInbox<CommandJob, LineMessage, GroupReplyScope>(
  reply,
  (command, text, tx, db, key, at) => {
    if (command.delivery !== 'push') throw new Error('Expected push command')
    deliveryOutbox(db).add(
      tx,
      key,
      { method: 'pushMessage', request: { to: command.context.subject, messages: [reply(text)] } },
      at,
    )
  },
)

export function stageScopedPush(
  scope: TransactionScope,
  key: string,
  request: PushRequest,
  guard: string,
) {
  stage(scope, key, { method: 'pushMessage', request }, guard)
}
