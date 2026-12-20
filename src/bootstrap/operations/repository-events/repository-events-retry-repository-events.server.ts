import { telegramDelivery } from '../telegram/telegram-activity.server.ts'
import { digestSchedule } from '../../dependencies/repository/firestore/repository-conversation.server.ts'
import { receiveMaintenanceRequest } from '../../../contexts/platform/adapters/inbound/http/http-maintenance.server.ts'
import { runMaintenanceSweep } from '../../../infrastructure/execution/execution-poll.server.ts'
import { enqueueConversationDigests } from '../line-messaging/line-messaging-conversation-digest.server.ts'
import { serverEnv } from '../../../environments/environment-server.server.ts'
import { sendLineDelivery } from '../line-messaging/line-messaging-line-delivery.server.ts'
import { retryIdentityDeletions } from '../account/account-identity-deletion.server.ts'
import { scheduledRepositoryActions } from '../repository/actions/repository-scheduled-actions.server.ts'
import { processDueSourceReminders } from '../account/reminder/account-source-reminder.server.ts'

export async function retryRepositoryEvents(request: Request) {
  return receiveMaintenanceRequest(request, serverEnv('CRON_SECRET'), async () => {
    const { adminFirestore } =
      await import('../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts')
    const db = adminFirestore()
    return runMaintenanceSweep({
      ...scheduledRepositoryActions(db),
      retryDeletions: retryIdentityDeletions,
      sendReminders: () => processDueSourceReminders(db),
      enqueueDigests: () => enqueueConversationDigests(digestSchedule(db)),
      deliverTelegram: telegramDelivery(db),
      deliverNext: () => sendLineDelivery(db),
    })
  })
}
