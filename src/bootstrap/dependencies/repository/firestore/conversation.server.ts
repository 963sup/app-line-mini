import type { Firestore } from 'firebase-admin/firestore'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { dueDigestLocations } from '../../../../infrastructure/persistence/repository/firestore/conversation.server.ts'
import { deliveryOutbox } from '../../../../infrastructure/persistence/messaging/line-outbox.server.ts'

export function conversationTransactions(db: Firestore) {
  return {
    unit: firestoreUnitOfWork(db),
    snapshot: <T>(work: (scope: TransactionScope) => Promise<T>) => readFirestoreSnapshot(db, work),
  }
}
export function digestSchedule(db: Firestore) {
  const outbox = deliveryOutbox(db)
  return {
    unit: firestoreUnitOfWork(db),
    due: (cutoff: number, limit: number) => dueDigestLocations(db, cutoff, limit),
    addDigest: outbox.addDigest.bind(outbox),
  }
}
