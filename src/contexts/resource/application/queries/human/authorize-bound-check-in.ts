import { isOrganizationId, matchesBindingScope } from '../../../../account/contracts/index.ts'
import type { GroupBinding } from '../../../../account/contracts/index.ts'

/** The same source authorization snapshot establishes binding incarnation and check-in/out eligibility. */
export async function authorizeBoundCheckIn<
  TAccess extends { ownerId: string; ownerGeneration: number; archived: boolean },
>(binding: GroupBinding, checkIn: () => Promise<TAccess | undefined>) {
  if (binding.resource.kind !== 'Repository' || !isOrganizationId(binding.ownerId)) return
  const access = await checkIn()
  if (
    !access ||
    access.archived ||
    !matchesBindingScope(binding, {
      ownerId: access.ownerId,
      incarnation: String(access.ownerGeneration),
    })
  )
    return
  return access
}
