export const profileStatusLimit = 80

const profileStatusDurations = {
  '30-minutes': 30 * 60_000,
  '1-hour': 60 * 60_000,
  '4-hours': 4 * 60 * 60_000,
  '1-day': 24 * 60 * 60_000,
  '1-week': 7 * 24 * 60 * 60_000,
} as const

export type ProfileStatusExpiration = keyof typeof profileStatusDurations | 'never' | 'keep'

export type ProfileStatus = Readonly<{
  message: string
  emoji: string
  busy: boolean
  organizationId: string | null
  expiresAt: number | null
}>

export type ProfileStatusCommand =
  | { action: 'clear-status'; expectedSubject: string }
  | ({
      action: 'set-status'
      expectedSubject: string
      expiration: ProfileStatusExpiration
    } & Omit<ProfileStatus, 'expiresAt'>)

export function isProfileStatusExpiration(value: unknown): value is ProfileStatusExpiration {
  return (
    typeof value === 'string' &&
    (value === 'never' || value === 'keep' || Object.hasOwn(profileStatusDurations, value))
  )
}

export function activeProfileStatus(status: ProfileStatus | undefined, now: number) {
  return status && (status.expiresAt === null || status.expiresAt > now) ? status : undefined
}

/** Only the author and current co-members can see a status restricted to an organization. */
export function visibleProfileStatus(
  status: ProfileStatus | undefined,
  author: string,
  viewer: string,
  members?: ReadonlyArray<string>,
) {
  if (!status?.organizationId || author === viewer) return status
  return members?.includes(author) && members.includes(viewer) ? status : undefined
}

/** Reuse the current expiry only while the previous status remains active. */
export function decideProfileStatus(
  uid: string,
  command: Extract<ProfileStatusCommand, { action: 'set-status' }>,
  previous: ProfileStatus | undefined,
  organization: { kind: string; members: ReadonlyArray<string> } | undefined,
  now: number,
) {
  const { message, emoji, busy, organizationId, expiration } = command
  if (
    organizationId &&
    (organization?.kind !== 'Organization' || !organization.members.includes(uid))
  )
    return { status: 'forbidden' } as const
  const active = activeProfileStatus(previous, now)
  if (expiration === 'keep' && !active) return { status: 'conflict' } as const
  const expiresAt =
    expiration === 'never'
      ? null
      : expiration === 'keep'
        ? (active?.expiresAt ?? null)
        : now + profileStatusDurations[expiration]
  return { status: 'ok', value: { message, emoji, busy, organizationId, expiresAt } } as const
}
