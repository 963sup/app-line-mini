import { enqueueConversationDigests } from '../line-messaging/conversation-digest.server.ts'
import { serverEnv } from '../../../environments/server.server.ts'
import { sendLineDelivery } from '../line-messaging/line-delivery.server.ts'
import { retryIdentityDeletions } from '../account/identity-deletion.server.ts'
import { runScheduledRepositoryActions } from '../repository/actions/scheduled-actions.server.ts'
import { processDueSourceReminders } from '../account/reminder/source-reminder.server.ts'

export async function retryRepositoryEvents(request: Request) {
  const secret = serverEnv('CRON_SECRET')
  const headers = { 'cache-control': 'no-store' }
  if (!secret || request.headers.get('authorization') !== 'Bearer ' + secret)
    return new Response(null, { status: 401, headers })
  const { adminFirestore } =
    await import('../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts')
  const db = adminFirestore()
  const [repositoryFailures, identityFailures, reminderFailures] = await Promise.all([
    runScheduledRepositoryActions(db),
    retryIdentityDeletions(),
    processDueSourceReminders(db),
  ])
  const failed = repositoryFailures + identityFailures + reminderFailures
  await enqueueConversationDigests(db)
  for (let count = 0; count < 20 && (await sendLineDelivery(db)); count++) {
    // Bound work per cron invocation.
  }
  return Response.json({ failed }, { status: failed ? 503 : 200, headers })
}
