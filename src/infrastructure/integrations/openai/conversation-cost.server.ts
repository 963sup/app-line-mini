export type ReserveCost = (maximum: number) => Promise<(actual: number) => Promise<void>>
export const outputLimit = 4096

/** Standard pricing in micro-USD. Unknown usage keeps the full hold. */
export async function meteredResponse(
  reserve: ReserveCost | undefined,
  vectors: number,
  send: () => Promise<Response>,
) {
  if (!reserve) return send()
  const settle = await reserve(
    Math.ceil(vectors ? (vectors * 8192) / 50 : (1047576 * 2 + outputLimit * 8) / 5),
  )
  const response = await send()
  const { usage } = await response.clone().json()
  const input = vectors ? usage?.prompt_tokens : usage?.input_tokens
  const output = vectors ? 0 : usage?.output_tokens
  if ([input, output].every((n) => Number.isSafeInteger(n) && n >= 0))
    await settle(Math.ceil(vectors ? input / 50 : (input * 2 + output * 8) / 5))
  return response
}
