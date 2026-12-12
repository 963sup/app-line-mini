/**
 * Execute a single outbound HTTP attempt with a deadline covering headers and body.
 * Provider adapters retain status classification, authentication, replay and response validation.
 * Do not follow redirects or retry requests implicitly.
 */
export function upstreamResponse(url: URL | string, init?: RequestInit, timeoutMs = 20_000) {
  const deadline = AbortSignal.timeout(timeoutMs)
  const signal = init?.signal ? AbortSignal.any([init.signal, deadline]) : deadline
  return fetch(url, { ...init, redirect: 'error', signal })
}

/** A discarded failure response must not retain an unread transport body. */
export async function discardUpstreamBody(response: Response) {
  if (!response.bodyUsed && response.body && !response.body.locked)
    await response.body.cancel().catch(() => {})
}

/** Preserve the existing numeric-status failure contract unless the provider supplies a mapping. */
export async function upstream(
  url: URL | string,
  init?: RequestInit,
  failure?: (response: Response) => Promise<unknown>,
  timeoutMs = 20_000,
) {
  const response = await upstreamResponse(url, init, timeoutMs)
  if (!response.ok) {
    try {
      throw failure ? await failure(response) : response.status
    } finally {
      await discardUpstreamBody(response)
    }
  }
  return response
}
