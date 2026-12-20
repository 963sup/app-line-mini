import type { VisibilityChange } from '../resource/resource-input.core.ts'
import { commitAuthorized } from '../operation/operation-authorized-write.core.ts'

export type SetVisibility = (
  change: VisibilityChange,
  ownerVersion: number | null,
) => Promise<boolean>

/** Reject a mismatched actor or missing owner before the version-checked write. */
export async function setOwnedVisibility(
  subject: string,
  input: VisibilityChange,
  resolve: (subject: string, organizationId?: string) => Promise<{ version?: number } | undefined>,
  write: SetVisibility,
) {
  const owner = await resolve(subject, input.ownerId === subject ? undefined : input.ownerId)
  return commitAuthorized(input, subject === input.subject && !!owner, (change) =>
    write(change, owner?.version ?? null),
  )
}
