import * as m from '../i18n/generated/messages.js'

const publicFailures = {
  unassigned: m.username_unassigned,
  inconsistent: m.username_inconsistent,
  conflict: m.failure_conflict,
  forbidden: m.failure_forbidden,
  invalid: m.failure_invalid,
  'not-found': m.failure_not_found,
  unauthenticated: m.failure_unauthenticated,
  limit: m.failure_limit,
} as const

/** Read a machine-readable source status without translating it or serializing the payload. */
function failureCode(failure: unknown): string | undefined {
  if (
    failure &&
    typeof failure === 'object' &&
    'status' in failure &&
    typeof failure.status === 'string'
  )
    return failure.status
}

/** Format only known public operation statuses. Keep the original code for troubleshooting;
 * unknown failures retain the existing diagnostic and never serialize arbitrary payloads.
 */
export function failureText(failure: unknown): string {
  if (failure instanceof Response) return `HTTP ${failure.status} ${failure.statusText}`.trim()
  if (failure instanceof Error) return String(failure)
  const code = failureCode(failure)
  if (code) {
    const message = Object.hasOwn(publicFailures, code)
      ? publicFailures[code as keyof typeof publicFailures]()
      : undefined
    return message ? `${message} (${code})` : code
  }
  return String(failure)
}

/** Show only recognized public statuses when the underlying diagnostic may contain private data. */
export function publicFailureText(failure: unknown, fallback: string): string {
  const code = failureCode(failure)
  return code && Object.hasOwn(publicFailures, code) ? failureText({ status: code }) : fallback
}
