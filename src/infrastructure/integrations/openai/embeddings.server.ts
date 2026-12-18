import { meteredResponse } from './conversation-cost.server.ts'
import type { ReserveCost } from './conversation-cost.server.ts'
import * as v from 'valibot'
import { vectorModel } from '../../../contexts/repository/contracts/index.ts'
import { requestOpenAI } from './request.server.ts'

export async function embed(texts: Array<string>, reserve?: ReserveCost) {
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
