export type { SetFollow } from '../application/social-set-follow.out-port.ts'
export type { ProfileRead } from '../application/social-read-public-profile.out-port.ts'
export { canFollowProfile } from '../domain/social-follow.model.ts'
export {
  activeProfileStatus,
  decideProfileStatus,
  visibleProfileStatus,
} from '../domain/social-profile-status.model.ts'
export type { ProfileStatus, ProfileStatusCommand } from '../domain/social-profile-status.model.ts'

export type { SponsorPages } from '../application/social-sponsor-pages.out-port.ts'
export type {
  SponsorAccount,
  SponsorProfile,
} from '../domain/social-sponsors-sponsor-page.model.ts'
