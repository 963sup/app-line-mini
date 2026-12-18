import * as v from 'valibot'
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

/** A completed response did not contain usable structured text. */
export class MissingStructuredOutput extends Error {}

/** 僅接受已完成回應的文字內容；拒絕或未完成的輸出不能交給來源用例採用。 */
export async function readStructuredOutput(response: Response): Promise<unknown> {
  const { output } = v.parse(
    v.object({
      status: v.literal('completed'),
      output: v.array(
        v.object({
          content: v.optional(
            v.array(v.object({ type: v.string(), text: v.optional(v.string()) })),
          ),
        }),
      ),
    }),
    await response.json(),
  )
  const fragments: Array<string> = []
  for (const item of output) {
    for (const part of item.content ?? []) {
      if (part.type !== 'output_text' || !part.text)
        throw new MissingStructuredOutput('模型未提供完整文字結果')
      fragments.push(part.text)
    }
  }
  if (!fragments.length) throw new MissingStructuredOutput('沒有模型辨識結果')
  return JSON.parse(fragments.join('\n'))
}
