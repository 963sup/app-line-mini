import { createHash } from 'node:crypto'
import { HTTPFetchError } from '@line/bot-sdk'

/** Stable for the original ordered parts across replays, even before an outbox exists. */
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

/** LINE grants a 24-hour retry window. Stop one minute early for transport/clock margin. */
export const lineRetryKeyLifetimeMs = 24 * 60 * 60 * 1000
export const lineRetryWindowMs = lineRetryKeyLifetimeMs - 60_000

/** A 409 alone is not acceptance. Require LINE's accepted-request identifier. */
export function acceptedLineRetry(error: unknown) {
  return (
    error instanceof HTTPFetchError &&
    error.status === 409 &&
    Boolean(error.headers.get('x-line-accepted-request-id')?.trim())
  )
}

/** Native Messaging API status only; never classify reply-token or notifier rotation by this rule. */
export function linePushFailure(error: unknown, sending: boolean) {
  const status = error instanceof HTTPFetchError ? error.status : 0
  const accepted = sending && acceptedLineRetry(error)
  const retryable = !status || status >= 500 || status === 429 || status === 408
  return { status, accepted, retryable, unconfirmed: sending && status === 409 && !accepted }
}
