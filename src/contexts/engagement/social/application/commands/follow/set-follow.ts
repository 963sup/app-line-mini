import { canReadPublicProfile } from '../../../../../governance/organization/contracts/index.ts'
import { canFollowProfile } from '../../../domain/follow/follow.ts'
import type { SetFollow } from '../../ports/out/follow/set-follow.ts'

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
