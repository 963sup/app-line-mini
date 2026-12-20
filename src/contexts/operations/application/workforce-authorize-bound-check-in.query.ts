import { isOrganizationId } from '../../governance/contracts/organization-public.api.ts'
import { matchesBindingScope } from '../../communication/contracts/channel-public.api.ts'
import type { CheckInSource } from '../ports/outbound/workforce-group-check-in.out-port.ts'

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
