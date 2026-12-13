import { isOrganizationId } from '../../../../account/contracts/index.ts'
import { matchesBindingScope, type GroupBinding } from '../../../domain/binding/group-binding.ts'

/** The same source authorization snapshot establishes binding incarnation and check-in/out eligibility. */
export async function authorizeBoundCheckIn<
  Access extends { ownerId: string; ownerGeneration: number; archived: boolean },
>(binding: GroupBinding, checkIn: () => Promise<Access | undefined>) {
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
