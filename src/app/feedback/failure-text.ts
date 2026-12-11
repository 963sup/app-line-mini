/** Format a failure for display without serializing its payload. */
export function failureText(failure: unknown): string {
  if (failure instanceof Response) return `HTTP ${failure.status} ${failure.statusText}`.trim()
  if (failure instanceof Error) return String(failure)
  if (
    failure &&
    typeof failure === 'object' &&
    'status' in failure &&
    typeof failure.status === 'string'
  )
    return failure.status
  return String(failure)
}
