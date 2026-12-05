import {
  firestoreEventBus,
  recordIssueClosure,
} from '../contexts/repository/composition/persistence.server.ts'
import { recordIssueAchievement } from '../contexts/account/composition/persistence.server.ts'

export function repositoryEventBus(db: Parameters<typeof firestoreEventBus>[0]) {
  return firestoreEventBus(db, [
    {
      name: 'account-achievements',
      type: 'issue.closed',
      handle: (tx, event) => recordIssueAchievement(db, tx, event),
    },
    {
      name: 'repository-actions',
      type: 'issue.closed',
      handle: (tx, event) => recordIssueClosure(db, tx, event),
    },
  ])
}

export async function retryRepositoryEvents(request: Request) {
  const secret = process.env.CRON_SECRET
  const headers = { 'cache-control': 'no-store' }
  if (!secret || request.headers.get('authorization') !== 'Bearer ' + secret)
    return new Response(null, { status: 401, headers })
  const { identityFirestore } = await import('../integrations/firebase/admin/identity.server.ts')
  const failed = await repositoryEventBus(identityFirestore()).retryPending()
  return Response.json({ failed }, { status: failed ? 503 : 200, headers })
}
