import * as v from 'valibot'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { readCompleteView } from '../../../../../../../infrastructure/persistence/firestore/firestore-read-complete-view.server.ts'
import { workPeriodSchema } from '../../../../../contracts/workforce-persistence.api.ts'
import { checkedCalendar } from './workforce-calendar-cache.server.ts'

/** Organization periods are read in the same authorization snapshot as the receipt. */
export async function workPeriods(attempt: TransactionScope, ownerId: string, subject: string) {
  const { db, transaction } = firestoreTransaction(attempt)
  const member = db
    .collection('humanParticipation')
    .doc(stableTupleKey(['organization', ownerId]))
    .collection('workforceMembers')
    .doc(stableTupleKey([subject]))
  const plans = member.collection('periods')
  const rows = await readCompleteView(transaction, plans, 100)
  const periods = rows.docs.map((doc) => v.parse(workPeriodSchema, doc.data()))
  return {
    periods,
    key: stableTupleKey,
    async head() {
      const doc = await transaction.get(db.collection('holidayCalendars').doc('google-tw'))
      const version: unknown = doc.get('version')
      return typeof version === 'string' && /^[a-f0-9]{64}$/.test(version) ? version : undefined
    },
    publish(period: v.InferOutput<typeof workPeriodSchema>, actor: string, now: number) {
      const ref = plans.doc(period.plan.days[0].date)
      transaction.set(ref, period)
      transaction.create(ref.collection('versions').doc(stableTupleKey([period.plan.version])), {
        period,
        actor,
        now,
      })
    },
    async decision(key: string) {
      const doc = await transaction.get(member.collection('reviews').doc(key))
      const status: unknown = doc.get('status')
      if (status === 'approved' || status === 'rejected') return status
      if (doc.exists) throw Error('Invalid overtime review')
      return 'pending' as const
    },
    decide(
      key: string,
      status: 'approved' | 'rejected',
      actor: string,
      date: string,
      amountMs: number,
      now: number,
    ) {
      transaction.create(member.collection('reviews').doc(key), {
        actor,
        date,
        status,
        amountMs,
        now,
      })
    },
    async calendar(version: string) {
      const ref = db
        .collection('holidayCalendars')
        .doc('google-tw')
        .collection('versions')
        .doc(version)
      const doc = await transaction.get(ref)
      return doc.exists ? checkedCalendar(doc.data(), version) : undefined
    },
  }
}
