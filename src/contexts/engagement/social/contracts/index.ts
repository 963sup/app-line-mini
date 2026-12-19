import type { ProfileStatus } from '../domain/profile/status.ts'

export type PublicProfileSummary = {
  organizations?: Array<string>
  id: string
  displayName: string
  bio?: string
  company?: string
  location?: string
  avatarUrl?: string
  status?: ProfileStatus
}

export type { InterfaceLocale } from '../domain/profile/interface-locale.ts'
export { isProfileStatusExpiration, profileStatusLimit } from '../domain/profile/status.ts'

export type { ProfileStatusCommand } from '../domain/profile/status.ts'
export { interfaceLocales } from '../domain/profile/interface-locale.ts'
