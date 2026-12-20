import { canReadPublicProfile } from '../../governance/contracts/organization-public.api.ts'
import { canFollowProfile } from '../domain/social-follow.entity.ts'
import type { SetFollow } from '../ports/outbound/social-set-follow.out-port.ts'

export async function setFollow(
  subject: string,
  profileId: string,
  following: boolean,
  canRead: boolean | ((subject: string) => boolean) = true,
  set: SetFollow,
) {
  if (
    !canReadPublicProfile(subject) ||
    !(typeof canRead === 'boolean' ? canRead : canRead(subject))
  )
    return { status: 'forbidden' } as const
  if (!canFollowProfile(subject, profileId)) return { status: 'invalid' } as const
  return (await set(profileId, following))
    ? ({ status: 'ok' } as const)
    : ({ status: 'not-found' } as const)
}
