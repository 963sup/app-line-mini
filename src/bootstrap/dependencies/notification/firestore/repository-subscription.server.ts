import type { Firestore } from 'firebase-admin/firestore'
import { createHash } from 'node:crypto'
import {
  readRepositorySummary,
  readRecentClosures,
} from '../../../operations/repository/collaboration.server.ts'
import { withFirestoreTransactionScope } from '../../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'

export function repositorySubscription(
  db: Firestore,
  subject: string,
  repositoryId: string,
  watching?: boolean,
) {
  const key = createHash('sha256')
    .update(JSON.stringify([subject, repositoryId]))
    .digest('hex')
  const ref = db.collection('repositorySubscriptions').doc(key)
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, async (scope) => {
      const repo = await readRepositorySummary(scope, repositoryId, subject)
      if (!repo) return { status: 'not-found' } as const
      const record = await tx.get(ref)
      const since = record.get('since') as number | undefined
      const active = watching ?? record.exists
      const recent =
        active && since !== undefined
          ? await readRecentClosures(scope, repositoryId, subject, since)
          : []
      if (watching === true && !record.exists)
        tx.create(ref, { subject, repositoryId, since: Date.now() })
      if (watching === false && record.exists) tx.delete(ref)
      return { status: 'ok', watching: active, recent } as const
    }),
  )
}
