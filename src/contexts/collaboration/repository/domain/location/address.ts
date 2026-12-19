import { coordinates } from '../../../../../core/resource/coordinates.ts'

/** A cleared address is null. Reject blank strings rather than storing two empty states. */
export function repositoryAddress(value: unknown): string | null {
  if (value === null) return null
  if (typeof value !== 'string') throw new Error('地址須為文字或 null')
  const address = value.trim()
  if (!address || address.length > 512) throw new Error('地址須為 1 至 512 個字元')
  return address
}

/** Keep the site point without a radius. Legacy fenced locations can use a coordinate address. */
function singleAddress(value: unknown) {
  if (!value || typeof value !== 'object' || !('address' in value)) throw new Error('缺少地址')
  const address = repositoryAddress(value.address)
  const radius = 'addressRadiusMeters' in value ? value.addressRadiusMeters : null
  const center = 'addressCenter' in value ? value.addressCenter : radius !== null ? address : null
  if (
    center != null &&
    (!address || typeof center !== 'string' || center.length > 512 || !coordinates(center))
  )
    throw new Error('位置座標無效')
  if (
    radius !== null &&
    (typeof radius !== 'number' || !Number.isSafeInteger(radius) || radius <= 0 || !center)
  )
    throw new Error('物理圍籬需要有效的中心座標及大於 0 的整數半徑')
  return {
    address,
    addressRadiusMeters: radius,
    addressCenter: typeof center === 'string' ? center.trim() : null,
  }
}

export type AdditionalSite = {
  address: string
  addressCenter: string
  addressRadiusMeters?: number
}
export const maximumAdditionalSites = 19

/** Replacement is versioned. An omitted collection is a legacy primary-only edit. */
export function addressSettings(
  value: unknown,
): ReturnType<typeof singleAddress> & { additionalSites?: Array<AdditionalSite> } {
  const primary = singleAddress(value)
  if (
    !value ||
    typeof value !== 'object' ||
    !('additionalSites' in value) ||
    value.additionalSites === undefined
  )
    return primary
  const { additionalSites } = value
  if (
    !('expectedVersion' in value) ||
    !Number.isSafeInteger(value.expectedVersion) ||
    !Array.isArray(additionalSites) ||
    additionalSites.length > maximumAdditionalSites ||
    (!primary.address && additionalSites.length)
  )
    throw Error('地點清單或版本無效')
  const sites = additionalSites.map((raw: unknown): AdditionalSite => {
    const site = singleAddress(raw)
    if (!site.address || !site.addressCenter) throw Error('其他地點需要地址和座標')
    return {
      address: site.address,
      addressCenter: site.addressCenter,
      ...(site.addressRadiusMeters !== null && { addressRadiusMeters: site.addressRadiusMeters }),
    }
  })
  return { ...primary, additionalSites: sites }
}
