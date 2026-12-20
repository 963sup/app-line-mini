import type { AdditionalSite } from './repository-location-address.model.ts'

type SiteRow = { address?: string; addressCenter?: string; addressRadiusMeters?: number }

/** Only current members with full read access can map a matching, active repository.
 * Keep the same precise-location disclosure as the directory, including additional sites. */
export function organizationMapRow(
  ownerId: string,
  member: boolean,
  permission: { canRead: boolean; summaryOnly: boolean; maintainRole: boolean },
  row: SiteRow & {
    ownerId: string
    name: string
    archived?: boolean
    additionalSites?: Array<AdditionalSite>
  },
) {
  if (
    !member ||
    row.ownerId !== ownerId ||
    row.archived ||
    !permission.canRead ||
    permission.summaryOnly ||
    !row.address
  )
    return
  return {
    name: row.name,
    address: row.address,
    ...(row.addressCenter && { addressCenter: row.addressCenter }),
    ...(row.addressRadiusMeters !== undefined && { addressRadiusMeters: row.addressRadiusMeters }),
    ...(permission.maintainRole && row.additionalSites && { additionalSites: row.additionalSites }),
  }
}
