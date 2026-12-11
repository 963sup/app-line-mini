/** 保留呼叫端取消與操作逾時兩個界限；回應本文沿用同一訊號。 */
export async function upstream(
  url: URL | string,
  init?: RequestInit,
  failure?: (response: Response) => Promise<unknown>,
  timeoutMs = 20_000,
) {
  const deadline = AbortSignal.timeout(timeoutMs)
  const response = await fetch(url, {
    ...init,
    signal: init?.signal ? AbortSignal.any([init.signal, deadline]) : deadline,
  })
  if (!response.ok) throw failure ? await failure(response) : response.status
  return response
}
