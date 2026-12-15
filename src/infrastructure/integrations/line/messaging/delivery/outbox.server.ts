import type { TransactionScope } from '../../../../../core/transaction/scope.ts'
import { firestoreTransaction } from '../../../firebase-admin/firestore/transaction-scope.server.ts'
import { isDeepStrictEqual } from 'node:util'
import { createHash } from 'node:crypto'
import type { messagingApi } from '@line/bot-sdk'
import type { RuntimeMessagingClient } from '../runtime-client.server.ts'
import {
  linePushFailure,
  lineRetryKeyLifetimeMs,
  lineRetryWindowMs,
} from './retry-protocol.server.ts'
import type { InterfaceLocale } from '../../../../../contexts/account/contracts/index.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'

export type Delivery =
  | { method: 'pushMessage'; request: messagingApi.PushMessageRequest }
  | { method: 'multicast'; request: messagingApi.MulticastRequest }
  | { method: 'broadcast'; request: messagingApi.BroadcastRequest }
  | { method: 'narrowcast'; request: messagingApi.NarrowcastRequest }

/** 排程工作只保存授權定位，不在傳輸收件匣複製聊天內容或已確認事項。 */
export type DigestLocation = {
  destination: string
  groupId: string
  policyId: string
  version: number
  slot: number
  /** Snapshot at enqueue; legacy jobs keep the original Traditional Chinese rendering. */
  locale?: InterfaceLocale
}
type Dispatch = {
  fingerprint?: string | null
  locale?: InterfaceLocale
  guard?: string
  delivery?: Delivery
  digest?: DigestLocation
  available: number
  firstAttempt?: number
  attempts: number
  state: 'pending' | 'accepted' | 'rejected' | 'expired' | 'unconfirmed' | 'inline-attempted'
}

export function deliveryRetryKey(parts: ReadonlyArray<string>) {
  const digest = createHash('sha256').update(JSON.stringify(parts)).digest('hex')
  return [
    digest.slice(0, 8),
    digest.slice(8, 12),
    '4' + digest.slice(13, 16),
    '8' + digest.slice(17, 20),
    digest.slice(20, 32),
  ].join('-')
}

export function deliveryOutbox(db: Firestore) {
  const records = db.collection('lineDeliveries')
  function add(
    transaction: Transaction,
    key: string,
    delivery: Delivery,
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
    add,
    addDigest(
      tx: Transaction,
      location: DigestLocation,
      expiresAt: number,
      now: number,
      state: 'expired' | 'pending',
    ) {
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
    enqueue(key: string, delivery: Delivery, now = Date.now()) {
      if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(key))
        throw new Error('需要固定 UUID retry key')
      return db.runTransaction(async (transaction) => {
        const existing = await transaction.get(records.doc(key))
        if (!existing.exists) add(transaction, key, delivery, now)
        else if (!isDeepStrictEqual(existing.get('delivery'), delivery))
          throw new Error('相同 retry key 不可變更投遞請求')
      })
    },
    /** Read one candidate normally. A full expired page signals progress (null), not idle (undefined). */
    claim(time: number | (() => number) = Date.now) {
      return db.runTransaction(async (transaction) => {
        const now = typeof time === 'number' ? time : time()
        const due = records
          .where('state', '==', 'pending')
          .where('available', '<=', now)
          .orderBy('available')
        const first = (await transaction.get(due.limit(1))).docs.at(0)
        if (!first) return undefined
        const expired = (job: Dispatch) =>
          job.firstAttempt !== undefined && job.firstAttempt <= now - lineRetryWindowMs
        // Finish all reads before staging writes. Only an expired head needs a bounded lookahead.
        const lookahead = 20
        const rest = expired(first.data() as Dispatch)
          ? (await transaction.get(due.startAfter(first).limit(lookahead))).docs
          : []
        for (const doc of [first, ...rest]) {
          const job = doc.data() as Dispatch
          if (expired(job)) {
            transaction.update(doc.ref, { state: job.fingerprint ? 'unconfirmed' : 'expired' })
            continue
          }
          const attempts = job.attempts + 1
          transaction.update(doc.ref, {
            firstAttempt: job.firstAttempt ?? now,
            available: now + (job.digest ? 120_000 : 30_000),
            attempts,
          })
          return {
            key: doc.id,
            delivery: job.delivery,
            digest: job.digest,
            guard: job.guard,
            attempts,
            previouslySent: !!job.fingerprint,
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
      delivery: Delivery | undefined,
      time: number | (() => number),
      attempts?: number,
      locale?: InterfaceLocale,
    ) {
      const fingerprint =
        delivery &&
        createHash('sha256')
          .update(JSON.stringify([delivery.method, delivery.request]))
          .digest('hex')
      const ref = records.doc(key)
      return db.runTransaction(async (tx) => {
        const job = (await tx.get(ref)).data() as Dispatch | undefined
        const now = typeof time === 'number' ? time : time()
        if (
          attempts !== undefined &&
          (job?.attempts !== attempts || job.state !== 'pending' || job.available <= now)
        )
          return 'stop'
        if (job?.state === 'accepted') return fingerprint === job.fingerprint ? 'accepted' : 'stop'
        if (job && job.state !== 'inline-attempted' && job.state !== 'pending') return 'stop'
        // 摘要工作建立時明確寫入 null。欄位缺失時無從查證派送歷史，禁止重用 key。
        if (job?.digest && job.fingerprint === undefined) {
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
    async acceptInline(key: string) {
      await records.doc(key).update({ state: 'accepted' })
    },
    settle(
      key: string,
      attempts: number,
      state: 'accepted' | 'rejected' | 'pending' | 'unconfirmed',
      clock = Date.now,
    ) {
      const delay = Math.min(300_000, 1000 * 2 ** Math.min(attempts, 9))
      const reference = records.doc(key)
      return db.runTransaction(async (transaction) => {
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

export async function processDelivery(
  outbox: ReturnType<typeof deliveryOutbox>,
  connection:
    | Pick<RuntimeMessagingClient, Delivery['method']>
    | (() =>
        | Pick<RuntimeMessagingClient, Delivery['method']>
        | Promise<Pick<RuntimeMessagingClient, Delivery['method']>>),
  time: number | (() => number) = Date.now,
  maySend?: (guard: string, delivery: Delivery) => Promise<boolean>,
  resolveDigest?: (location: DigestLocation) => Promise<Delivery | undefined>,
) {
  const clock = typeof time === 'number' ? () => time : time
  const job = await outbox.claim(clock)
  if (job === null) return true
  if (job === undefined) return false
  const { key, attempts } = job
  let sending = false
  try {
    if (job.guard && (!maySend || !job.delivery))
      throw new Error('LINE delivery requires an eligibility check')
    if (job.digest && !resolveDigest) throw Error('缺少排程派送授權解析')
    const client = typeof connection === 'function' ? await connection() : connection
    if (job.guard && !(await maySend!(job.guard, job.delivery!))) {
      await outbox.pin(key, undefined, clock, attempts)
      return true
    }
    const delivery = job.digest ? await resolveDigest!(job.digest) : job.delivery
    const decision = await outbox.pin(key, delivery, clock, attempts)
    if (decision !== 'send' || !delivery) return true
    sending = true
    switch (delivery.method) {
      case 'pushMessage':
        await client.pushMessage(delivery.request, key)
        break
      case 'multicast':
        await client.multicast(delivery.request, key)
        break
      case 'narrowcast':
        await client.narrowcast(delivery.request, key)
        break
      case 'broadcast':
        await client.broadcast(delivery.request, key)
        break
    }
  } catch (error) {
    const { status, accepted, retryable: retry } = linePushFailure(error, sending)
    if (!accepted)
      console.warn(
        'LINE delivery failed',
        key,
        attempts,
        status || (error instanceof Error ? error.name : typeof error),
      )
    await outbox.settle(
      key,
      attempts,
      accepted
        ? 'accepted'
        : retry
          ? 'pending'
          : job.previouslySent || (sending && status === 409)
            ? 'unconfirmed'
            : 'rejected',
      clock,
    )
    return true
  }
  await outbox.settle(key, attempts, 'accepted', clock)
  return true
}

/** Stage the private push in the source transaction. The worker rechecks its guard before sending. */
export function stageTrialPush(
  scope: TransactionScope,
  key: string,
  request: messagingApi.PushMessageRequest,
  guard: string,
) {
  const { db, transaction } = firestoreTransaction(scope)
  deliveryOutbox(db).add(transaction, key, { method: 'pushMessage', request }, Date.now(), guard)
}
