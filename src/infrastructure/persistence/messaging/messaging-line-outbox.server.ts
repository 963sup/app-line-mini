import { adminFirestore } from '../../integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { runFirestoreTransaction } from '../../integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { isDeepStrictEqual } from 'node:util'
import { createHash } from 'node:crypto'
import type { InterfaceLocale } from '../../../contexts/platform/contracts/preference-public.api.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'

/** 排程工作只保存授權定位，不在傳輸收件匣複製聊天內容或已確認事項。 */
export type DigestLocation = {
  destination: string
  groupId: string
  policyId: string
  version: number
  slot: number
  locale: InterfaceLocale
}
export function createDeliveryOutbox<TDelivery extends { method: string; request: object }>({
  deliveryRetryKey,
  lineRetryWindowMs,
  lineRetryKeyLifetimeMs,
}: {
  deliveryRetryKey: (parts: ReadonlyArray<string>) => string
  lineRetryWindowMs: number
  lineRetryKeyLifetimeMs: number
}) {
  type Dispatch = {
    fingerprint?: string | null
    locale?: InterfaceLocale
    guard?: string
    delivery?: TDelivery
    digest?: DigestLocation
    available: number
    firstAttempt?: number
    attempts: number
    state: 'pending' | 'accepted' | 'rejected' | 'expired' | 'unconfirmed' | 'inline-attempted'
  }

  function deliveryFingerprint(delivery: TDelivery) {
    return createHash('sha256')
      .update(JSON.stringify([delivery.method, delivery.request]))
      .digest('hex')
  }

  function deliveryOutbox(db: Firestore = adminFirestore()) {
    const records = db.collection('lineDeliveries')
    function enqueueDelivery(
      transaction: Transaction,
      key: string,
      delivery: TDelivery,
      now: number,
      guard?: string,
    ) {
      transaction.create(records.doc(key), {
        delivery,
        ...(guard ? { guard } : {}),
        available: now,
        attempts: 0,
        state: 'pending',
      } satisfies Dispatch)
    }
    return {
      add: enqueueDelivery,
      addDigest(
        scope: TransactionScope,
        location: DigestLocation,
        expiresAt: number,
        now: number,
        state: 'expired' | 'pending',
      ) {
        const { db: source, transaction: tx } = firestoreTransaction(scope)
        if (source !== db) throw Error('交易範圍與資料庫不一致')
        const key = deliveryRetryKey([
          'conversation-digest',
          location.policyId,
          String(location.slot),
        ])
        tx.create(records.doc(key), {
          digest: location,
          fingerprint: null,
          expiresAt: new Date(expiresAt),
          state,
          available: now,
          attempts: 0,
        })
      },
      enqueue(key: string, delivery: TDelivery, now = Date.now()) {
        if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(key))
          throw new Error('需要固定 UUID retry key')
        return runFirestoreTransaction(db, async (transaction) => {
          const existing = await transaction.get(records.doc(key))
          if (!existing.exists) enqueueDelivery(transaction, key, delivery, now)
          else if (!isDeepStrictEqual(existing.get('delivery'), delivery))
            throw new Error('相同 retry key 不可變更投遞請求')
        })
      },
      /** Read one candidate normally. A full expired page signals progress (null), not idle (undefined). */
      claim(time: number | (() => number) = Date.now) {
        return runFirestoreTransaction(db, async (transaction) => {
          const now = typeof time === 'number' ? time : time()
          const due = records
            .where('state', '==', 'pending')
            .where('available', '<=', now)
            .orderBy('available')
          const first = (await transaction.get(due.limit(1))).docs.at(0)
          if (!first) return undefined
          const hasRetryWindowExpired = (job: Dispatch) =>
            job.firstAttempt !== undefined && job.firstAttempt <= now - lineRetryWindowMs
          // Finish all reads before staging writes. Only an expired head needs a bounded lookahead.
          const lookahead = 20
          const rest = hasRetryWindowExpired(first.data() as Dispatch)
            ? (await transaction.get(due.startAfter(first).limit(lookahead))).docs
            : []
          for (const doc of [first, ...rest]) {
            const job = doc.data() as Dispatch
            if (hasRetryWindowExpired(job)) {
              transaction.update(doc.ref, { state: job.fingerprint ? 'unconfirmed' : 'expired' })
              continue
            }
            const attempts = job.attempts + 1
            const firstAttempt = job.firstAttempt ?? now
            const available = now + (job.digest ? 120_000 : 30_000)
            transaction.update(doc.ref, {
              firstAttempt,
              available,
              attempts,
            })
            return {
              key: doc.id,
              delivery: job.delivery,
              digest: job.digest,
              guard: job.guard,
              attempts,
              previouslySent: !!job.fingerprint,
              sendBefore: Math.min(available, firstAttempt + lineRetryWindowMs),
            }
          }
          return rest.length === lookahead ? null : undefined
        })
      },
      /** A previous inline attempt owns the rendering locale for its retry key. */
      async pinnedLocale(key: string): Promise<InterfaceLocale | undefined> {
        const job = (await records.doc(key).get()).data() as Dispatch | undefined
        return job?.fingerprint ? (job.locale ?? 'zh-TW') : undefined
      },
      /** 將同一次推送綁定到實際收件人與訊息，僅保存指紋。工作租約過期者不能開始派送。 */
      pin(
        key: string,
        delivery: TDelivery | undefined,
        time: number | (() => number),
        attempts?: number,
        locale?: InterfaceLocale,
      ): Promise<'send' | 'accepted' | 'stop'> {
        const fingerprint = delivery && deliveryFingerprint(delivery)
        const ref = records.doc(key)
        return runFirestoreTransaction(db, async (tx) => {
          const job = (await tx.get(ref)).data() as Dispatch | undefined
          const now = typeof time === 'number' ? time : time()
          if (
            attempts !== undefined &&
            (job?.attempts !== attempts || job.state !== 'pending' || job.available <= now)
          )
            return 'stop'
          // An inline send never owns a durable worker's lease, even with the same key.
          if (attempts === undefined && job?.state === 'pending') return 'stop'
          if (job?.state === 'accepted')
            return fingerprint === job.fingerprint ? 'accepted' : 'stop'
          if (job && job.state !== 'inline-attempted' && job.state !== 'pending') return 'stop'
          // 摘要工作建立時明確寫入 null。欄位缺失時無從查證派送歷史，禁止重用 key。
          if (
            (job?.digest && job.fingerprint === undefined) ||
            (job?.state === 'inline-attempted' &&
              (!job.fingerprint || job.firstAttempt === undefined))
          ) {
            tx.update(ref, { state: 'unconfirmed' })
            return 'stop'
          }
          if (
            !fingerprint ||
            (job?.fingerprint && job.fingerprint !== fingerprint) ||
            (job?.firstAttempt !== undefined && job.firstAttempt <= now - lineRetryWindowMs)
          ) {
            if (job) tx.update(ref, { state: job.fingerprint ? 'unconfirmed' : 'rejected' })
            return 'stop'
          }
          if (!job)
            tx.create(ref, {
              fingerprint,
              ...(locale ? { locale } : {}),
              state: 'inline-attempted',
              firstAttempt: now,
              expiresAt: new Date(now + lineRetryKeyLifetimeMs),
            })
          else if (!job.fingerprint) tx.update(ref, { fingerprint, ...(locale ? { locale } : {}) })
          return 'send'
        })
      },
      /** A late response may only acknowledge the same still-pinned inline request. */
      async acceptInline(key: string, delivery: TDelivery) {
        const fingerprint = deliveryFingerprint(delivery)
        const ref = records.doc(key)
        return runFirestoreTransaction(db, async (tx) => {
          const current = (await tx.get(ref)).data() as Dispatch | undefined
          if (current?.fingerprint !== fingerprint) return false
          if (current.state === 'accepted') return true
          if (current.state !== 'inline-attempted') return false
          tx.update(ref, { state: 'accepted' })
          return true
        })
      },
      settle(
        key: string,
        attempts: number,
        state: 'accepted' | 'rejected' | 'pending' | 'unconfirmed',
        clock = Date.now,
      ) {
        const delay = Math.min(300_000, 1000 * 2 ** Math.min(attempts, 9))
        const reference = records.doc(key)
        return runFirestoreTransaction(db, async (transaction) => {
          const job = (await transaction.get(reference)).data() as Dispatch | undefined
          const now = clock()
          if (job?.state === 'pending' && job.attempts === attempts && job.available > now)
            transaction.update(reference, { state, available: now + delay })
        })
      },
      async status(key: string) {
        return (await records.doc(key).get()).get('state')
      },
    }
  }

  function stage(scope: TransactionScope, key: string, delivery: TDelivery, guard: string) {
    const { db, transaction } = firestoreTransaction(scope)
    deliveryOutbox(db).add(transaction, key, delivery, Date.now(), guard)
  }
  return { deliveryOutbox, stage }
}
