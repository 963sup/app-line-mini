import { requiredProviderKey } from '../../../environments/server.server.ts'
import { upstream } from '../../http/request/upstream.server.ts'

/** 模型推論給予獨立的有限等待時間。逾時由呼叫端依來源重試，避免在傳輸層重複計費。 */
export function requestOpenAI(
  path: 'embeddings' | 'responses' | 'audio/transcriptions',
  body: object,
  failure?: (response: Response) => Promise<unknown>,
  signal?: AbortSignal,
  timeoutMs = 60_000,
) {
  const headers = new Headers({ authorization: 'Bearer ' + requiredProviderKey('OPENAI_API_KEY') })
  if (!(body instanceof FormData)) headers.set('content-type', 'application/json')
  return upstream(
    'https://api.openai.com/v1/' + path,
    {
      method: 'POST',
      headers,
      body: body instanceof FormData ? body : JSON.stringify(body),
      signal,
    },
    failure,
    timeoutMs,
  )
}
