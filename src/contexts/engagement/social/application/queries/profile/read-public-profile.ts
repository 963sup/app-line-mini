import type { Principal } from '../../../../../../core/identity/principal.ts'
import { canReadPublicProfile } from '../../../../../governance/organization/contracts/index.ts'
import type { FollowList, ProfileRead } from '../../ports/out/profile/read-public-profile.ts'

export async function readPublicProfile(
  viewer: Principal | boolean,
  id: string,
  tab: FollowList | undefined,
  read: ProfileRead,
) {
  const allowed = typeof viewer === 'boolean' ? viewer : canReadPublicProfile(viewer.subject)
  if (!allowed) return { status: 'forbidden' } as const
  const result = await read(id, tab)
  return result ? ({ status: 'ok', ...result } as const) : ({ status: 'not-found' } as const)
}
