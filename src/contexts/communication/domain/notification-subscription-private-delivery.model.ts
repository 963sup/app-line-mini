export type PrivateDestination = {
  to: string
  destination: string
  observedAt: number
  enabled: boolean
  channel?: 'telegram'
  generation?: string
}

type ActiveLink = { generation: string; changed: number; chat: string; bot: string }

function validTime(time: number) {
  return Number.isSafeInteger(time) && time >= 0
}

/** Only a newer observation may replace consent. The current link supplies its own generation. */
export function privatePreferenceChange(
  prior: PrivateDestination | undefined,
  input: PrivateDestination,
  link?: ActiveLink,
) {
  if (!validTime(input.observedAt)) return 'reject'
  if (input.channel === 'telegram') {
    if (!link?.generation || input.observedAt <= link.changed) return 'reject'
    input = { ...input, generation: link.generation }
  }
  if (!prior || prior.observedAt < input.observedAt) return { record: input }
  return prior.observedAt === input.observedAt &&
    prior.destination === input.destination &&
    prior.to === input.to &&
    prior.enabled === input.enabled &&
    prior.channel === input.channel &&
    prior.generation === input.generation
    ? 'replay'
    : 'reject'
}

/** Revocation and rebinding invalidate the old selection without mutating its historical record. */
export function selectedActivityDestination(
  preference: PrivateDestination | undefined,
  link?: ActiveLink,
) {
  if (preference?.enabled !== true || !validTime(preference.observedAt)) return
  if (preference.channel === undefined) return { ...preference, channel: 'line' as const }
  if (link?.generation && preference.generation === link.generation)
    return {
      channel: 'telegram' as const,
      to: link.chat,
      destination: link.bot,
      observedAt: preference.observedAt,
    }
}
