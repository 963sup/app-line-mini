import * as v from 'valibot'
import { requestOpenAI } from '../transport/openai-execute-request.server.ts'
import { meteredResponse } from '../usage/openai-metered-execution.server.ts'
import type { ReserveCost } from '../usage/openai-usage.types.ts'

/** Validate the model and restore input order before returning vectors. */
export async function embed(vectorModel: string, texts: Array<string>, reserve?: ReserveCost) {
  if (!texts.length) return []
  const response = await meteredResponse(reserve, texts.length, () =>
    requestOpenAI(
      'embeddings',
      { model: vectorModel, input: texts, dimensions: 512 },
      undefined,
      undefined,
      10000,
    ),
  )
  const { data } = v.parse(
    v.object({
      model: v.literal(vectorModel),
      data: v.pipe(
        v.array(
          v.object({
            index: v.number(),
            embedding: v.pipe(v.array(v.pipe(v.number(), v.finite())), v.length(512)),
          }),
        ),
        v.length(texts.length),
      ),
    }),
    await response.json(),
  )
  return data
    .sort((a, b) => a.index - b.index)
    .map((item, i) => {
      if (item.index !== i) throw Error('向量順序錯誤')
      return item.embedding
    })
}
