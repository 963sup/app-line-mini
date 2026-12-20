import type { Firestore } from 'firebase-admin/firestore'
import type { TransactionScope } from '../../../../core/transaction/transaction-scope.core.ts'
import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { dueDigestLocations } from '../../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-conversation.server.ts'
import { deliveryOutbox } from '../../../../infrastructure/persistence/messaging/messaging-line-outbox.server.ts'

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
