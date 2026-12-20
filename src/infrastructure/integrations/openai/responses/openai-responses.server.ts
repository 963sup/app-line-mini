import { readBoundedBody } from '../../../http/request/http-bounded-body.server.ts'
import { configured as hasKey } from '../transport/openai-config.server.ts'
import { requestOpenAI } from '../transport/openai-execute-request.server.ts'
import { rejection } from '../transport/openai-classify-error.protocol.ts'
import type { Rejection } from '../transport/openai-classify-error.protocol.ts'
import { meteredResponse, outputLimit } from '../usage/openai-metered-execution.server.ts'
import type { ReserveCost as Reservation } from '../usage/openai-usage.types.ts'
import { responseCost } from '../usage/openai-calculate-cost.protocol.ts'
import { structuredText } from './openai-responses.schema.ts'
import {
  invalidStructuredOutput as invalid,
  parseStructuredOutput,
} from './openai-responses.response.ts'
import { settleUsage } from './openai-responses.usage.ts'

export type ReserveCost = Reservation
export const invalidStructuredOutput = invalid
const model = 'gpt-4.1-mini'
/** 群組 AI 工作共用不保存輸入的結構化回應傳輸。 */
export async function createStructuredResponse(
  name: string,
  instructions: string,
  input: unknown,
  schema: object,
  reserve?: ReserveCost,
) {
  const response = await meteredResponse(reserve, 0, () =>
    requestOpenAI('responses', {
      ...(reserve && { max_output_tokens: outputLimit }),
      model,
      store: false,
      instructions,
      input: JSON.stringify(input),
      text: structuredText(name, schema),
    }),
  )
  return parseStructuredOutput(await response.json())
}

/** Reserve a bounded hold for a fixed short input and at most 32 output tokens.
 * Unknown usage retains the hold, just like ordinary conversation requests. */
export async function probeAssistant(
  reserve: ReserveCost,
): Promise<
  | { model: string; output: unknown }
  | { model: string; failure: Rejection | 'timeout' | 'missing-key' | 'invalid-output' }
> {
  if (!hasKey()) return { model, failure: 'missing-key' }
  const maximum = responseCost(1152, 32)
  const settle = await reserve(maximum)
  let failure: Rejection = 'unavailable'
  let response: Response
  try {
    response = await requestOpenAI(
      'responses',
      {
        model,
        store: false,
        max_output_tokens: 32,
        input: 'Return the sum of 2 and 3 as an integer in the answer field.',
        text: structuredText('assistant_check', {
          type: 'object',
          properties: { answer: { type: 'integer' } },
          required: ['answer'],
          additionalProperties: false,
        }),
      },
      async (res) => {
        failure = await rejection(res)
        return failure
      },
      undefined,
      15000,
    )
  } catch (error) {
    return {
      model,
      failure: error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : failure,
    }
  }
  let result: unknown
  try {
    const bytes = await readBoundedBody(response, 65536)
    if (!bytes) return { model, failure: 'invalid-output' }
    result = JSON.parse(bytes.toString('utf8'))
  } catch (error) {
    return {
      model,
      failure:
        error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'invalid-output',
    }
  }
  await settleUsage(result, maximum, settle)
  try {
    return { model, output: parseStructuredOutput(result) }
  } catch {
    return { model, failure: 'invalid-output' }
  }
}
