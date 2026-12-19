import { isOrganizationId } from '../../../../../governance/organization/contracts/index.ts'
import { matchesBindingScope } from '../../../../../communication/channel/contracts/index.ts'
import type { CheckInSource } from '../../ports/out/participation/group-check-in.ts'

/** The same source authorization snapshot establishes binding incarnation and check-in/out eligibility. */
export async function authorizeBoundCheckIn<
  TAccess extends { ownerId: string; ownerGeneration: number; archived: boolean },
>(
  binding: Pick<CheckInSource, 'resource' | 'ownerId' | 'incarnation'>,
  checkIn: () => Promise<TAccess | undefined>,
) {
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
