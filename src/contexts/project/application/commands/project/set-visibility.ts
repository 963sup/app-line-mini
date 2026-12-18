import type { SetVisibility, VisibilityChange } from '../../ports/out/project/set-visibility.ts'

export async function setProjectVisibility(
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

/** Match the authenticated personal owner or resolve the named organization. */
export async function setProjectVisibilityForActor(
  subject: string,
  input: VisibilityChange,
  resolve: (subject: string, organizationId?: string) => Promise<{ version?: number } | undefined>,
  write: SetVisibility,
) {
  const owner = await resolve(subject, input.ownerId === subject ? undefined : input.ownerId)
  return setProjectVisibility(subject, input, owner, write)
}
