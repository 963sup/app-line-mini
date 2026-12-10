export const profileStatusLimit = 80

export const profileStatusDurations = {
  '30-minutes': 30 * 60_000,
  '1-hour': 60 * 60_000,
  '4-hours': 4 * 60 * 60_000,
  '1-day': 24 * 60 * 60_000,
  '1-week': 7 * 24 * 60 * 60_000,
} as const

export type ProfileStatusExpiration = keyof typeof profileStatusDurations | 'never' | 'keep'

export type ProfileStatus = {
  message: string
  emoji: string
  busy: boolean
  organizationId: string | null
  expiresAt: number | null
}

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
