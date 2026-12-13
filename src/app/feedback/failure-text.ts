import * as m from '../i18n/generated/messages.js'

const publicFailures = {
  conflict: m.failure_conflict,
  forbidden: m.failure_forbidden,
  invalid: m.failure_invalid,
  'not-found': m.failure_not_found,
  unauthenticated: m.failure_unauthenticated,
  limit: m.failure_limit,
} as const

/** Format only known public operation statuses. Keep the original code for troubleshooting;
 * unknown failures retain the existing diagnostic and never serialize arbitrary payloads.
 */
export function failureText(failure: unknown): string {
  if (failure instanceof Response) return `HTTP ${failure.status} ${failure.statusText}`.trim()
  if (failure instanceof Error) return String(failure)
  if (
    failure &&
    typeof failure === 'object' &&
    'status' in failure &&
    typeof failure.status === 'string'
  ) {
    const code = failure.status
    const message = Object.hasOwn(publicFailures, code)
      ? publicFailures[code as keyof typeof publicFailures]()
      : undefined
    return message ? `${message} (${code})` : code
  }
  return String(failure)
}
