import type { ProfileStatusCommand } from '../../domain/social-profile-status.vo.ts'

export type ProfileChange =
  | ProfileStatusCommand
  | { action: 'delete' }
  | {
      action: 'rename'
      name: string
      bio?: string
      details?: {
        publicEmail?: string | null
        blog?: string | null
        twitterUsername?: string | null
        hireable?: boolean | null
        company?: string
        location?: string
        avatarUrl?: string
      }
    }
