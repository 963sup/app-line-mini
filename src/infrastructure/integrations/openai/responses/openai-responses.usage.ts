import * as v from 'valibot'
import { responseCost } from '../usage/openai-calculate-cost.protocol.ts'

export async function settleUsage(
  result: unknown,
  maximum: number,
  settle: (actual: number) => Promise<void>,
) {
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
}
