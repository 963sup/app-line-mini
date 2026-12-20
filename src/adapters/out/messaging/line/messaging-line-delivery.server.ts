import { dispatchIfCurrent } from '../messaging-dispatch.adapter.ts'

type Clock = () => number
type Outcome = 'accepted' | 'pending' | 'rejected' | 'unconfirmed'

interface DeliveryQueue<TDelivery, TDigest> {
  /** A full expired page means progress (null), while undefined means idle. */
  claim: (clock: Clock) => Promise<
    | {
        key: string
        attempts: number
        sendBefore: number
        previouslySent: boolean
        guard?: string
        digest?: TDigest
        delivery?: TDelivery
      }
    | null
    | undefined
  >
  pin: (
    key: string,
    delivery: TDelivery | undefined,
    clock: Clock,
    attempts: number,
  ) => Promise<'send' | 'accepted' | 'stop'>
  settle: (key: string, attempts: number, state: Outcome, clock: Clock) => Promise<void>
}

/** Process one leased LINE job. The source supplies eligibility and rendering.
 * Only pinned requests may reach the external sender, outside the storage transaction.
 */
export function createLineDeliveryProcessor<TClient extends object, TDelivery, TDigest>(
  send: (client: TClient, delivery: TDelivery, key: string) => Promise<void>,
  classify: (
    error: unknown,
    sending: boolean,
  ) => { status: number; accepted: boolean; retryable: boolean; unconfirmed: boolean },
) {
  return async function processDelivery(
    outbox: DeliveryQueue<TDelivery, TDigest>,
    connection: TClient | (() => TClient | Promise<TClient>),
    time: number | Clock = Date.now,
    maySend?: (guard: string, delivery: TDelivery) => Promise<boolean>,
    resolveDigest?: (location: TDigest) => Promise<TDelivery | undefined>,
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
      const authorized =
        !job.guard || Boolean(maySend && job.delivery && (await maySend(job.guard, job.delivery)))
      const delivery = !authorized
        ? undefined
        : job.digest && resolveDigest
          ? await resolveDigest(job.digest)
          : job.delivery
      const decision = await outbox.pin(key, delivery, clock, attempts)
      if (!delivery) return true
      // Pin commits asynchronously. A valid lease in its callback may be stale on return.
      const outcome = await dispatchIfCurrent(
        {
          kind: 'notification',
          authorized,
          reserved: decision === 'send',
          sendBefore: job.sendBefore,
          clock,
        },
        () => {
          sending = true
          return send(client, delivery, key)
        },
      )
      if (outcome === 'stopped') return true
    } catch (error) {
      const { status, accepted, retryable: retry, unconfirmed } = classify(error, sending)
      if (!accepted) console.warn('LINE delivery failed', key, attempts, status || 'unknown')
      await outbox.settle(
        key,
        attempts,
        accepted
          ? 'accepted'
          : retry
            ? 'pending'
            : job.previouslySent || unconfirmed
              ? 'unconfirmed'
              : 'rejected',
        clock,
      )
      return true
    }
    await outbox.settle(key, attempts, 'accepted', clock)
    return true
  }
}
