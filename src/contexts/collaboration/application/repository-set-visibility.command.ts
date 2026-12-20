import type { ResolveWriteOwner } from './repository-manage-repository.out-port.ts'
import type { SetVisibility, VisibilityChange } from './repository-set-visibility.out-port.ts'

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

/** Resolve the current owner before the writer verifies the visibility version. */
export async function changeRepositoryVisibility(
  subject: string,
  input: VisibilityChange,
  resolve: ResolveWriteOwner,
  write: SetVisibility,
) {
  const owner = await resolve(subject, input.ownerId === subject ? undefined : input.ownerId)
  return setRepositoryVisibility(subject, input, owner, write)
}
