import type { ProfileStatus } from '../domain/social-profile-status.model.ts'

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

export {
  isProfileStatusExpiration,
  profileStatusLimit,
} from '../domain/social-profile-status.model.ts'

export type { ProfileStatusCommand } from '../domain/social-profile-status.model.ts'
