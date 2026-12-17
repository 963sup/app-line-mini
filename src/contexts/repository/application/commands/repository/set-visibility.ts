import type { SetVisibility, VisibilityChange } from '../../ports/out/repository/set-visibility.ts'

export async function setRepositoryVisibility(
  subject: string,
  input: VisibilityChange,
  owner: { version?: number } | undefined,
  write: SetVisibility,
) {
  if (subject !== input.subject || !owner) return { status: 'forbidden' } as const
  return (await write(input, owner.version ?? null))
    ? ({ status: 'ok' } as const)
    : ({ status: 'conflict' } as const)
}
