import { isDeepStrictEqual } from 'node:util'
import { HTTPFetchError, type LineBotClient, type messagingApi } from '@line/bot-sdk'
import type { Firestore, Transaction } from 'firebase-admin/firestore'

export type Delivery =
  | { method: 'pushMessage'; request: messagingApi.PushMessageRequest }
  | { method: 'multicast'; request: messagingApi.MulticastRequest }
  | { method: 'broadcast'; request: messagingApi.BroadcastRequest }
  | { method: 'narrowcast'; request: messagingApi.NarrowcastRequest }

type Dispatch = { delivery: Delivery; available: number; firstAttempt?: number; attempts: number; state: 'pending' | 'accepted' | 'rejected' | 'expired' }

export function deliveryOutbox(db: Firestore) {
  const records = db.collection('lineDeliveries')
  function add(transaction: Transaction, key: string, delivery: Delivery, now: number) {
    transaction.create(records.doc(key), { delivery, available: now, attempts: 0, state: 'pending' } satisfies Dispatch)
  }
  return {
    add,
    enqueue(key: string, delivery: Delivery, now = Date.now()) {
      if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(key)) throw new Error('需要固定 UUID retry key')
      return db.runTransaction(async (transaction) => {
        const existing = await transaction.get(records.doc(key))
        if (!existing.exists) add(transaction, key, delivery, now)
        else if (!isDeepStrictEqual(existing.get('delivery'), delivery))
          throw new Error('相同 retry key 不可變更投遞請求')
      })
    },
    claim(now = Date.now()) {
      return db.runTransaction(async (transaction) => {
        const due = await transaction.get(records.where('state', '==', 'pending').where('available', '<=', now).limit(20))
        for (const doc of due.docs) {
          const job = doc.data() as Dispatch
          if (job.firstAttempt !== undefined && job.firstAttempt <= now - 86_340_000) {
            transaction.update(doc.ref, { state: 'expired' })
            continue
          }
          const attempts = job.attempts + 1
          transaction.update(doc.ref, { firstAttempt: job.firstAttempt ?? now, available: now + 30_000, attempts })
          return { key: doc.id, delivery: job.delivery, attempts }
        }
        return undefined
      })
    },
    settle(key: string, attempts: number, state: 'accepted' | 'rejected' | 'pending', now = Date.now()) {
      const delay = Math.min(300_000, 1000 * 2 ** Math.min(attempts, 9))
      const reference = records.doc(key)
      return db.runTransaction(async (transaction) => {
        const job = (await transaction.get(reference)).data() as Dispatch | undefined
        if (job?.state === 'pending' && job.attempts === attempts) transaction.update(reference, { state, available: now + delay })
      })
    },
    async status(key: string) {
      return (await records.doc(key).get()).get('state')
    },
  }
}

export async function processDelivery(outbox: ReturnType<typeof deliveryOutbox>, connection: Pick<LineBotClient, Delivery['method']> | (() => Promise<Pick<LineBotClient, Delivery['method']>>), now = Date.now()) {
  const job = await outbox.claim(now)
  if (!job) return false
  const { key, attempts, delivery } = job
  try {
    const client = typeof connection === 'function' ? await connection() : connection
    switch (delivery.method) {
      case 'pushMessage': await client.pushMessage(delivery.request, key); break
      case 'multicast': await client.multicast(delivery.request, key); break
      case 'narrowcast': await client.narrowcast(delivery.request, key); break
      case 'broadcast': await client.broadcast(delivery.request, key); break
    }
  } catch (error) {
    const status = error instanceof HTTPFetchError ? error.status : 0
    const accepted = error instanceof HTTPFetchError && status === 409 && error.headers.has('x-line-accepted-request-id')
    const retry = !status || status >= 500 || status === 429 || status === 408
    if (!accepted) console.warn('LINE delivery failed', key, attempts, status || (error instanceof Error ? error.name : typeof error))
    await outbox.settle(key, attempts, accepted ? 'accepted' : retry ? 'pending' : 'rejected', now)
    return true
  }
  await outbox.settle(key, attempts, 'accepted', now)
  return true
}
