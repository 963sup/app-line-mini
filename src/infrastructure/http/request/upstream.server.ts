export async function upstream(
  url: URL | string,
  init?: RequestInit,
  failure?: (response: Response) => Promise<unknown>,
) {
  const response = await fetch(url, {
    ...init,
    signal: init?.signal ?? AbortSignal.timeout(20_000),
  })
  if (!response.ok) throw failure ? await failure(response) : response.status
  return response
}
