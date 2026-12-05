import type { SetStar } from '../ports/out/set-star.ts'
export async function execute(repositoryId: string, starred: boolean, set: SetStar) {
  return (await set(repositoryId, starred))
    ? ({ status: 'ok' } as const)
    : ({ status: 'not-found' } as const)
}
