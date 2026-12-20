import type { SetStar } from '../ports/outbound/repository-set-star.out-port.ts'

export async function setStar(repositoryId: string, starred: boolean, set: SetStar) {
  return (await set(repositoryId, starred))
    ? ({ status: 'ok' } as const)
    : ({ status: 'not-found' } as const)
}

export async function updateStarList(
  input: { name: string; repositoryId?: string; included?: boolean },
  update: (name: string, id?: string, included?: boolean) => Promise<boolean>,
) {
  const ok = await update(input.name, input.repositoryId, input.included)
  return ok ? ({ status: 'ok' } as const) : ({ status: 'not-found' } as const)
}
