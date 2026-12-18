import { responseCost } from './conversation-cost.server.ts'
import * as v from 'valibot'
import type { ReserveCost } from './conversation-cost.server.ts'
import { serverEnv } from '../../../environments/server.server.ts'
import { readBoundedBody } from '../../http/request/bounded-body.server.ts'
import { conversationModel as model } from './structured-response.server.ts'
import { parseStructuredOutput, structuredText } from './structured-output.server.ts'
import { requestOpenAI } from './request.server.ts'

type Rejection =
  | 'authentication'
  | 'quota'
  | 'rate-limit'
  | 'model-unavailable'
  | 'permission'
  | 'unavailable'

async function rejection(response: Response): Promise<Rejection> {
  if (response.status === 401) return 'authentication'
  const bytes = await readBoundedBody(response, 16384)
  const parsed = v.safeParse(
    v.object({ error: v.object({ code: v.nullish(v.string()), type: v.optional(v.string()) }) }),
    bytes?.length ? JSON.parse(bytes.toString('utf8')) : undefined,
  )
  const reason = parsed.success ? parsed.output.error : undefined
  const code = reason?.code ?? reason?.type
  if (response.status === 429) {
    if (
      code === 'insufficient_quota' ||
      code === 'billing_hard_limit_reached' ||
      reason?.type === 'insufficient_quota'
    )
      return 'quota'
    if (code === 'rate_limit_exceeded' || reason?.type === 'rate_limit_exceeded')
      return 'rate-limit'
  }
  if (code === 'model_not_found' || code === 'model_access_denied') return 'model-unavailable'
  return response.status === 403 ? 'permission' : 'unavailable'
}

/** Reserve a bounded hold for a fixed short input and at most 32 output tokens.
 * Unknown usage retains the hold, just like ordinary conversation requests. */
export async function probeAssistant(
  reserve: ReserveCost,
): Promise<
  | { model: string; output: unknown }
  | { model: string; failure: Rejection | 'timeout' | 'missing-key' | 'invalid-output' }
> {
  if (!serverEnv('OPENAI_API_KEY')?.trim()) return { model, failure: 'missing-key' }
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
  const tokens = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
  const usage = v.safeParse(
    v.object({ usage: v.object({ input_tokens: tokens, output_tokens: tokens }) }),
    result,
  )
  if (usage.success) {
    const { input_tokens, output_tokens } = usage.output.usage
    const cost = responseCost(input_tokens, output_tokens)
    if (cost <= maximum) await settle(cost)
  }
  try {
    return { model, output: parseStructuredOutput(result) }
  } catch {
    return { model, failure: 'invalid-output' }
  }
}
