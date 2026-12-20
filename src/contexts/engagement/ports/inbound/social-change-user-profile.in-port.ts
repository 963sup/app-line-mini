import type { ProfileStatusCommand } from '../../domain/social-profile-status.vo.ts'

export type ProfileChange =
  | ProfileStatusCommand
  | { action: 'delete' }
  | {
      action: 'rename'
      name: string
      bio?: string
      details?: { company?: string; location?: string; avatarUrl?: string }
    }
