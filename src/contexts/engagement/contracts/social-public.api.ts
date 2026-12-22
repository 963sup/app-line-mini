import type { ProfileStatus } from '../domain/social-profile-status.vo.ts'

export type PublicProfileSummary = {
  organizations?: Array<string>
  id: string
  displayName: string
  publicEmail?: string
  blog?: string
  twitterUsername?: string
  hireable?: boolean
  bio?: string
  company?: string
  location?: string
  avatarUrl?: string
  status?: ProfileStatus
}

export { parseProfileStatus } from './social-profile-status-input.schema.ts'
