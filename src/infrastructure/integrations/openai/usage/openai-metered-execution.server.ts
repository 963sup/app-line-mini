import type { ReserveCost } from './openai-usage.types.ts'
import { responseCost } from './openai-calculate-cost.protocol.ts'

export const outputLimit = 4096

/** Standard pricing in micro-USD. Unknown usage keeps the full hold. */
export async function meteredResponse(
  reserve: ReserveCost | undefined,
  vectors: number,
  send: () => Promise<Response>,
) {
  if (!reserve) return send()
  const settle = await reserve(
    vectors ? Math.ceil((vectors * 8192) / 50) : responseCost(1047576, outputLimit),
  )
  const response = await send()
  const { usage } = await response.clone().json()
  const input = vectors ? usage?.prompt_tokens : usage?.input_tokens
  const output = vectors ? 0 : usage?.output_tokens
  if ([input, output].every((n) => Number.isSafeInteger(n) && n >= 0))
    await settle(vectors ? Math.ceil(input / 50) : responseCost(input, output))
  return response
}
