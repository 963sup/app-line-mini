import { apiKey } from './openai-config.server.ts'

export function requestOptions(body: object, signal?: AbortSignal) {
  const headers = new Headers({ authorization: 'Bearer ' + apiKey() })
  if (!(body instanceof FormData)) headers.set('content-type', 'application/json')
  return {
    method: 'POST',
    headers,
    body: body instanceof FormData ? body : JSON.stringify(body),
    signal,
  }
}
