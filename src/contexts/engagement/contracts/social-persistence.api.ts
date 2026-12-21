export type { SetFollow } from '../ports/outbound/social-set-follow.out-port.ts'
export type { ProfileRead } from '../ports/outbound/social-read-public-profile.out-port.ts'
export { canFollowProfile } from '../domain/social-follow.entity.ts'
export {
  activeProfileStatus,
  decideProfileStatus,
  visibleProfileStatus,
} from '../domain/social-profile-status.vo.ts'
export type { ProfileStatus, ProfileStatusCommand } from '../domain/social-profile-status.vo.ts'

export { changeSavedSponsors } from '../domain/social-sponsors-sponsor-page.aggregate.ts'
export type { SponsorPages } from '../ports/outbound/social-sponsor-pages.out-port.ts'
export type {
  SponsorAccount,
  SponsorProfile,
} from '../domain/social-sponsors-sponsor-page.aggregate.ts'
