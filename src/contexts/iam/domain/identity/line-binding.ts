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
  channel?: 'telegram'
  generation?: string
}

export function isValidObservationTime(value: number) {
  return Number.isSafeInteger(value) && value >= 0
}

export function privatePreferenceChange(
  prior: PrivateDestination | undefined,
  input: PrivateDestination,
) {
  if (!isValidObservationTime(input.observedAt)) return 'reject'
  if (prior && prior.observedAt >= input.observedAt) {
    return prior.observedAt === input.observedAt &&
      prior.destination === input.destination &&
      prior.to === input.to &&
      prior.enabled === input.enabled &&
      prior.channel === input.channel &&
      prior.generation === input.generation
      ? 'replay'
      : 'reject'
  }
  return 'record'
}

export function activePrivateDestination(preference: PrivateDestination | undefined) {
  if (preference?.enabled === true && isValidObservationTime(preference.observedAt))
    return preference
}

export function ownsLineBinding(
  uid: string,
  bindingUid: unknown,
  resolved: ReturnType<typeof resolveLineBinding>,
) {
  return bindingUid === uid && resolved.state === 'registered' && resolved.uid === uid
}

export function selectedActivityDestination(
  preference: PrivateDestination | undefined,
  link?: { state: string; chat: string; bot: string; generation: string },
) {
  const active = activePrivateDestination(preference)
  if (!active) return
  if (active.channel === undefined) return { ...active, channel: 'line' as const }
  if (link?.state === 'linked' && link.generation && active.generation === link.generation)
    return {
      channel: 'telegram' as const,
      to: link.chat,
      destination: link.bot,
      observedAt: active.observedAt,
    }
}
