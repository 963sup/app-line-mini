/** 登入與註冊共用同一身分判定。替代入口僅能佐證主綁定，不能單獨取得帳戶。 */
export function resolveLineBinding(primaryUid: unknown, alternate?: { uid: unknown }) {
  if (alternate && alternate.uid !== primaryUid) return { state: 'conflict' } as const
  if (typeof primaryUid === 'string') return { state: 'registered', uid: primaryUid } as const
  return { state: 'unregistered' } as const
}

/** Consent belongs to a verified account and one LINE destination. */
export type PrivateDestination = {
  to: string
  destination: string
  observedAt: number
  enabled: boolean
}

export function validObservationTime(value: number) {
  return Number.isSafeInteger(value) && value >= 0
}

export function privatePreferenceChange(
  prior: PrivateDestination | undefined,
  input: PrivateDestination,
) {
  if (!validObservationTime(input.observedAt)) return 'reject'
  if (prior && prior.observedAt >= input.observedAt) {
    return prior.observedAt === input.observedAt &&
      prior.destination === input.destination &&
      prior.to === input.to &&
      prior.enabled === input.enabled
      ? 'replay'
      : 'reject'
  }
  return 'record'
}

export function activePrivateDestination(preference: PrivateDestination | undefined) {
  if (preference?.enabled === true && validObservationTime(preference.observedAt)) return preference
}

export function ownsLineBinding(
  uid: string,
  bindingUid: unknown,
  resolved: ReturnType<typeof resolveLineBinding>,
) {
  return bindingUid === uid && resolved.state === 'registered' && resolved.uid === uid
}
