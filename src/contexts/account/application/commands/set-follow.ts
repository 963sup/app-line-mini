import type { SetFollow } from '../ports/out/set-follow.ts'
export async function execute(
  subject: string,
  profileId: string,
  following: boolean,
  canRead: boolean,
  set: SetFollow,
) {
  if (!canRead) return { status: 'forbidden' } as const
  if (subject === profileId) return { status: 'invalid' } as const
  return (await set(profileId, following))
    ? ({ status: 'ok' } as const)
    : ({ status: 'not-found' } as const)
}
