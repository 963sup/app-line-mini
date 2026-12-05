import type { RepositoryLink, WriteRepositoryLink } from '../ports/out/manage-repository-links.ts'

export async function execute(
  link: RepositoryLink,
  canManage: boolean,
  write: WriteRepositoryLink,
) {
  if (!canManage) return { status: 'forbidden' } as const
  return (await write(link)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
