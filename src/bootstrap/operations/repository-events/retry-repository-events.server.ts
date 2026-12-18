import { telegramDelivery } from '../telegram/activity.server.ts'
import { digestSchedule } from '../../dependencies/repository/firestore/conversation.server.ts'
import { receiveMaintenanceRequest } from '../../../adapters/in/http/maintenance.server.ts'
import { runMaintenanceSweep } from '../../../infrastructure/execution/poll.server.ts'
import { enqueueConversationDigests } from '../line-messaging/conversation-digest.server.ts'
import { serverEnv } from '../../../environments/server.server.ts'
import { sendLineDelivery } from '../line-messaging/line-delivery.server.ts'
import { retryIdentityDeletions } from '../account/identity-deletion.server.ts'
import { scheduledRepositoryActions } from '../repository/actions/scheduled-actions.server.ts'
import { processDueSourceReminders } from '../account/reminder/source-reminder.server.ts'

export async function retryRepositoryEvents(request: Request) {
  return receiveMaintenanceRequest(request, serverEnv('CRON_SECRET'), async () => {
    const { adminFirestore } =
      await import('../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts')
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
