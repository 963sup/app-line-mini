import { HTTPFetchError } from '@line/bot-sdk'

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
  return { status, accepted, retryable }
}
