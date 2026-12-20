import { chatLinks } from '../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-chat-link.server.ts'
import { authorizePrivateActivity } from '../../../contexts/collaboration/contracts/repository-application.api.ts'
import { deliverTelegramActivity } from '../../../contexts/communication/adapters/outbound/messaging/telegram/messaging-activity.server.ts'
import { telegramActivityQueue } from '../../../infrastructure/persistence/messaging/messaging-telegram-activity.server.ts'
import { readActivityDestination } from '../../../contexts/governance/adapters/outbound/persistence/iam/firestore/iam-line-identity.server.ts'
import { readActivityEvent } from '../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-activity.server.ts'
import { isFirebaseUserEnabled } from '../../../infrastructure/integrations/firebase-admin/auth/firebase-admin-identity.server.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { readFirestoreSnapshot } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { configuredTelegramSender } from '../../../infrastructure/integrations/telegram/telegram-messaging.server.ts'
import { serverEnv } from '../../../environments/environment-server.server.ts'
import { repositoryActivityAccess } from '../resource/human/resource-access.server.ts'

export function telegramDelivery(
  db = adminFirestore(),
  sender:
    | { botId: string; send: (to: string, text: string) => Promise<unknown> }
    | undefined = configuredTelegramSender(serverEnv('TELEGRAM_BOT_TOKEN')),
) {
  return (
    sender &&
    ((target?: { repositoryId: string; id: string }) =>
      deliverTelegramActivity({
        ...telegramActivityQueue(db, target),
        bot: sender.botId,
        clock: Date.now,
        send: sender.send,
        authorize: (job) =>
          authorizePrivateActivity(job, job.to, {
            channel: 'telegram',
            action: job.action,
            access: repositoryActivityAccess,
            destination: readActivityDestination.bind(null, chatLinks),
            snapshot: (read) => readFirestoreSnapshot(db, read),
            event: readActivityEvent,
            enabled: isFirebaseUserEnabled,
            bot: () => Promise.resolve(sender.botId),
          }),
      }))
  )
}
