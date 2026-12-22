/** Browser transport: preserve the native response and caller cancellation; never retry. */
export async function requestOk(path: string, init: RequestInit): Promise<Response> {
  const response = await fetch(path, init)
  if (!response.ok) throw response
  return response
}

export function postJson(path: string, input: object, signal?: AbortSignal): Promise<Response> {
  return requestOk(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
    signal,
  })
}

export function patchJson(path: string, input: object): Promise<Response> {
  return requestOk(path, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  })
}
