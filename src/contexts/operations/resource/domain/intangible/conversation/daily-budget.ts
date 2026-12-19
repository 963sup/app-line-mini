/** No carry-over. Unknown outcomes retain their reservation. */
export function reserveDailySpend(used: number, maximum: number, limit: number) {
  if (
    ![used, maximum, limit].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    maximum === 0 ||
    maximum > limit - used
  )
    return null
  return used + maximum
}
