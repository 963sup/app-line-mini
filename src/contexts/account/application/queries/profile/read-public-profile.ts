import type { FollowList, ProfileRead } from '../../ports/out/profile/read-public-profile.ts'

export async function readPublicProfile(
  allowed: boolean,
  id: string,
  tab: FollowList | undefined,
  read: ProfileRead,
) {
  if (!allowed) return { status: 'forbidden' } as const
  const result = await read(id, tab)
  return result ? ({ status: 'ok', ...result } as const) : ({ status: 'not-found' } as const)
}
