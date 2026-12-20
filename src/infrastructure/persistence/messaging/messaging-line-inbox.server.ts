import { adminFirestore } from '../../integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { runFirestoreTransaction } from '../../integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import { createHash, randomUUID } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  GroupReplyScope,
  LineMessage,
} from '../../integrations/line/messaging/delivery/line-protocol.protocol.ts'
import { deliveryOutbox } from './messaging-line-outbox.server.ts'
import type {
  Batch,
  CommandJob,
} from '../../integrations/line/messaging/events/line-events.protocol.ts'

type Job = {
  group?: GroupReplyScope | null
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
  payload: CommandJob | LineMessage | null
  received: number
  position: number
  available: number
  attempts: number
  replyAttempted?: boolean
}
type Lease = { id: string; available: number }
const pageSize = 20
const replyLifetime = 55_000

/** One stored shape for normal webhook replies and replies staged with a group receipt. */
function pendingReply(
  token: string,
  payload: LineMessage,
  received: number,
  position: number,
): Job {
  return {
    state: 'pending',
    group: null,
    token,
    payload,
    received,
    available: received,
    attempts: 0,
    replyAttempted: false,
    position,
  }
}

export function openInbox(db: Firestore = adminFirestore()) {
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
    update: (transaction: Transaction, current: Job, now: number) => Partial<Job>,
    clock: () => number,
  ) {
    const reference = records.doc(job.id)
    return runFirestoreTransaction(db, async (transaction) => {
      const current = (await transaction.get(reference)).data() as Job | undefined
      const now = clock()
      if (
        current?.state !== state ||
        current.available !== job.available ||
        current.available <= now
      )
        return false
      transaction.update(reference, update(transaction, current, now))
      return true
    })
  }
  async function lease(state: 'command' | 'pending', time: number | (() => number), id?: string) {
    const clock = typeof time === 'number' ? () => time : time
    return runFirestoreTransaction(db, async (transaction) => {
      const due = clock()
      const candidates = id
        ? [await transaction.get(records.doc(id))]
        : (
            await transaction.get(
              records
                .where('state', '==', state)
                .where('available', '<=', due)
                .orderBy('available')
                .orderBy('received')
                .orderBy('position')
                .limit(pageSize),
            )
          ).docs
      // Each retry samples its own deadline after Firestore resolves the read.
      const now = clock()
      for (const record of candidates) {
        const job = record.data() as Job | undefined
        if (!job || job.state !== state || job.available > now) continue
        if (
          state === 'pending' &&
          (job.group === undefined || job.received <= now - replyLifetime || !job.token)
        ) {
          transaction.update(record.ref, {
            state:
              job.replyAttempted || (job.replyAttempted === undefined && job.attempts > 0)
                ? 'unconfirmed'
                : 'expired',
            token: null,
            payload: null,
            group: null,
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
      // A full expired page is progress. Let the worker request the next bounded page.
      return candidates.length === pageSize ? null : undefined
    })
  }

  return {
    async renewCommand(job: Lease, clock = Date.now) {
      let available = job.available
      if (
        await withLease(
          job,
          'command',
          (_transaction, _current, now) => {
            available = now + 30_000
            return { available }
          },
          clock,
        )
      )
        job.available = available
    },
    async claimCommand(time: number | (() => number) = Date.now) {
      const job = await lease('command', time)
      if (job && typeof time === 'function' && job.available <= time()) return null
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
        (transaction, current, at) => {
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
          if (!current.token || current.received <= at - replyLifetime)
            return { state: 'expired', token: null, payload: null }
          return {
            state: 'pending',
            group: null,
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
          const record: Job = job.command
            ? {
                state: 'command',
                token: job.token,
                payload: job.command,
                received: now,
                available: now,
                attempts: 0,
                position: index,
              }
            : pendingReply(job.token, job.message, now, index)
          transaction.create(references[index], {
            ...record,
            payload: JSON.parse(JSON.stringify(record.payload)),
          })
        }
      })
    },
    stageReply(
      tx: Transaction,
      destination: string,
      eventId: string,
      token: string,
      message: LineMessage,
      now: number,
      group: GroupReplyScope,
    ) {
      const ref = eventRef(destination, eventId)
      tx.create(ref, { ...pendingReply(token, message, now, 0), group })
      return ref.id
    },
    async claim(time: number | (() => number) = Date.now, id?: string) {
      const job = await lease('pending', time, id)
      if (job === null) return null
      return (
        (job?.token &&
          job.group !== undefined && {
            group: job.group,
            id: job.id,
            token: job.token,
            available: job.available,
            sendBefore: Math.min(job.available, job.received + replyLifetime),
            message: job.payload as LineMessage,
            previouslyAttempted: job.replyAttempted ?? job.attempts > 1,
          }) ||
        undefined
      )
    },
    finish(job: Lease, state: 'sent' | 'rejected' | 'unconfirmed' | 'expired', clock = Date.now) {
      return withLease(
        job,
        'pending',
        () => ({ state, token: null, payload: null, group: null }),
        clock,
      )
    },
  }
}

/** Stage the reply with the source receipt, without contacting LINE during retries. */
export function stageGroupReply(
  scope: TransactionScope,
  destination: string,
  eventId: string,
  token: string,
  message: LineMessage,
  now: number,
  group: GroupReplyScope,
) {
  const { db, transaction } = firestoreTransaction(scope)
  return openInbox(db).stageReply(transaction, destination, eventId, token, message, now, group)
}
