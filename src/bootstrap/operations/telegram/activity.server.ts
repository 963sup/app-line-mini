import { authorizePrivateActivity } from '../../../contexts/repository/contracts/application.ts'
import { deliverTelegramActivity } from '../../../adapters/out/messaging/telegram/activity.server.ts'
import { telegramActivityQueue } from '../../../infrastructure/persistence/messaging/telegram-activity.server.ts'
import { readActivityDestination } from '../../../infrastructure/persistence/iam/firestore/line-identity.server.ts'
import { readActivityEvent } from '../../../infrastructure/persistence/repository/firestore/activity.server.ts'
import { isFirebaseUserEnabled } from '../../../infrastructure/integrations/firebase-admin/auth/identity.server.ts'
import {
  adminFirestore,
  readFirestoreSnapshot,
  telegram,
} from '../../../infrastructure/index.server.ts'
import { serverEnv } from '../../../environments/server.server.ts'
import { repositoryActivityAccess } from '../resource/human/access.server.ts'

export function telegramDelivery(
  db = adminFirestore(),
  sender:
    | { botId: string; send: (to: string, text: string) => Promise<unknown> }
    | undefined = telegram.configuredTelegramSender(serverEnv('TELEGRAM_BOT_TOKEN')),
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
            destination: readActivityDestination,
            snapshot: (read) => readFirestoreSnapshot(db, read),
            event: readActivityEvent,
            enabled: isFirebaseUserEnabled,
            bot: () => Promise.resolve(sender.botId),
          }),
      }))
  )
}
