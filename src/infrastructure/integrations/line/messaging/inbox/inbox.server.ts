import type { TransactionScope } from '../../../../../core/transaction/scope.ts'
import { firestoreTransaction } from '../../../firebase-admin/firestore/transaction-scope.server.ts'
import { runFirestoreTransaction } from '../../../firebase-admin/firestore/unit-of-work.server.ts'
import { createHash, randomUUID } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type { messagingApi } from '@line/bot-sdk'
import { deliveryOutbox } from '../delivery/outbox.server.ts'
import type { Batch, CommandJob } from '../events/events.ts'

type Job = {
  state:
    | 'command'
    | 'pending'
    | 'sent'
    | 'rejected'
    | 'expired'
    | 'unconfirmed'
    | 'done'
    | 'authentication-required'
    | 'failed'
  token: string | null
  payload: CommandJob | messagingApi.Message | null
  received: number
  position: number
  available: number
  attempts: number
  replyAttempted?: boolean
}
type Lease = { id: string; available: number }

export function openInbox(db: Firestore) {
  const records = db.collection('lineJobs')
  const outbox = deliveryOutbox(db)
  const eventRef = (destination: string, eventId: string) =>
    records.doc(
      createHash('sha256')
        .update(JSON.stringify([destination, eventId]))
        .digest('hex'),
    )

  /** 到期後即喪失提交資格，即使下一位消費者尚未領取。每次交易重試重新查時。 */
  async function withLease(
    job: Lease,
    state: Job['state'],
    update: (transaction: Transaction, current: Job) => Partial<Job>,
    clock: () => number,
  ) {
    const reference = records.doc(job.id)
    return runFirestoreTransaction(db, async (transaction) => {
      const current = (await transaction.get(reference)).data() as Job | undefined
      if (
        current?.state !== state ||
        current.available !== job.available ||
        current.available <= clock()
      )
        return false
      transaction.update(reference, update(transaction, current))
      return true
    })
  }
  async function lease(state: 'command' | 'pending', now: number, id?: string) {
    return runFirestoreTransaction(db, async (transaction) => {
      const candidates = id
        ? [await transaction.get(records.doc(id))]
        : (
            await transaction.get(
              records
                .where('state', '==', state)
                .where('available', '<=', now)
                .orderBy('available')
                .orderBy('received')
                .orderBy('position')
                .limit(20),
            )
          ).docs
      for (const record of candidates) {
        const job = record.data() as Job | undefined
        if (!job || job.state !== state || job.available > now) continue
        if (state === 'pending' && (job.received <= now - 55_000 || !job.token)) {
          transaction.update(record.ref, {
            state:
              job.replyAttempted || (job.replyAttempted === undefined && job.attempts > 0)
                ? 'unconfirmed'
                : 'expired',
            token: null,
            payload: null,
          })
          continue
        }
        if (state === 'command' && job.attempts >= 8) {
          transaction.update(record.ref, { state: 'failed', token: null })
          continue
        }
        const available = now + (state === 'command' ? 30_000 : 10_000)
        const attempts = job.attempts + 1
        transaction.update(record.ref, {
          available,
          attempts,
          ...(state === 'pending' && { replyAttempted: true }),
        })
        return { ...job, id: record.id, available, attempts }
      }
      return undefined
    })
  }

  return {
    async renewCommand(job: Lease, clock = Date.now) {
      let available = job.available
      if (
        await withLease(
          job,
          'command',
          () => {
            available = clock() + 30_000
            return { available }
          },
          clock,
        )
      )
        job.available = available
    },
    async claimCommand(now = Date.now()) {
      const job = await lease('command', now)
      return (
        job && {
          id: job.id,
          available: job.available,
          attempts: job.attempts,
          command: job.payload as CommandJob,
        }
      )
    },
    async completeCommand(job: Lease & { command: CommandJob }, text: string, now?: number) {
      const retryKey = randomUUID()
      const clock = now === undefined ? Date.now : () => now
      return withLease(
        job,
        'command',
        (transaction, current) => {
          const at = clock()
          const command = job.command
          if (command.kind !== 'event' && command.delivery === 'push') {
            outbox.add(
              transaction,
              retryKey,
              {
                method: 'pushMessage',
                request: { to: command.context.subject, messages: [{ type: 'text', text }] },
              },
              at,
            )
            return { state: 'done', token: null, payload: null }
          }
          if (command.delivery !== 'reply') return { state: 'done', token: null, payload: null }
          if (!current.token || current.received <= at - 55_000)
            return { state: 'expired', token: null, payload: null }
          return {
            state: 'pending',
            available: at,
            replyAttempted: false,
            payload: { type: 'text', text },
          }
        },
        clock,
      )
    },
    skipUnauthenticated(job: Lease) {
      return withLease(
        job,
        'command',
        () => ({
          state: 'authentication-required',
          token: null,
          payload: null,
        }),
        Date.now,
      )
    },
    async failCommand(job: Lease & { attempts: number }, clock = Date.now) {
      if (job.attempts >= 8)
        await withLease(job, 'command', () => ({ state: 'failed', token: null }), clock)
    },
    retryFailed(destination: string, eventId: string, now = Date.now()) {
      const reference = eventRef(destination, eventId)
      return runFirestoreTransaction(db, async (transaction) => {
        if ((await transaction.get(reference)).get('state') !== 'failed') return false
        transaction.update(reference, { attempts: 0, state: 'command', available: now })
        return true
      })
    },
    accept(batch: Batch, now = Date.now()) {
      const jobs = new Map<string, Batch['jobs'][number]>()
      for (const job of batch.jobs) if (!jobs.has(job.eventId)) jobs.set(job.eventId, job)
      const distinct = [...jobs.values()]
      if (!distinct.length) return Promise.resolve()
      return runFirestoreTransaction(db, async (transaction) => {
        const references = distinct.map((job) => eventRef(batch.destination, job.eventId))
        const existing = await transaction.getAll(...references)
        for (const [index, job] of distinct.entries()) {
          if (existing[index].exists) continue
          transaction.create(references[index], {
            state: job.command ? 'command' : 'pending',
            token: job.token,
            payload: JSON.parse(JSON.stringify(job.command ?? job.message)),
            received: now,
            available: now,
            attempts: 0,
            ...(!job.command && { replyAttempted: false }),
            position: index,
          } satisfies Job)
        }
      })
    },
    stageReply(
      tx: Transaction,
      destination: string,
      eventId: string,
      token: string,
      message: messagingApi.Message,
      now: number,
    ) {
      const ref = eventRef(destination, eventId)
      tx.create(ref, {
        state: 'pending',
        token,
        payload: message,
        received: now,
        available: now,
        attempts: 0,
        replyAttempted: false,
        position: 0,
      } satisfies Job)
      return ref.id
    },
    async claim(now = Date.now(), id?: string) {
      const job = await lease('pending', now, id)
      return (
        (job?.token && {
          id: job.id,
          token: job.token,
          available: job.available,
          message: job.payload as messagingApi.Message,
          previouslyAttempted: job.replyAttempted ?? job.attempts > 1,
        }) ||
        undefined
      )
    },
    finish(job: Lease, state: 'sent' | 'rejected' | 'unconfirmed', clock = Date.now) {
      return withLease(job, 'pending', () => ({ state, token: null, payload: null }), clock)
    },
  }
}

/** Stage the reply with the source receipt, without contacting LINE during retries. */
export function stageGroupReply(
  scope: TransactionScope,
  destination: string,
  eventId: string,
  token: string,
  message: messagingApi.Message,
  now: number,
) {
  const { db, transaction } = firestoreTransaction(scope)
  return openInbox(db).stageReply(transaction, destination, eventId, token, message, now)
}
