import { upstream } from '../../../http/request/http-upstream.server.ts'
import { requestOptions } from './openai-client.server.ts'
/** 模型推論給予獨立的有限等待時間。逾時由呼叫端依來源重試，避免在傳輸層重複計費。 */
export function requestOpenAI(
  path: 'embeddings' | 'responses' | 'audio/transcriptions',
  body: object,
  failure?: (response: Response) => Promise<unknown>,
  signal?: AbortSignal,
  timeoutMs = 60_000,
) {
  return upstream(
    'https://api.openai.com/v1/' + path,
    requestOptions(body, signal),
    failure,
    timeoutMs,
  )
}
