import { distanceInKm, forecastCounty, sitePoint } from '../domain/repository-location.model.ts'
import type { RepositorySite } from '../domain/repository-location.model.ts'

type Target = { ownerId: string; repositoryId: string }
type LocationRequest = Target & { destination?: Target }
type Period = {
  start: string
  end: string
  min: string
  max: string
  rain: string
  weather: string
}
type LocationResult =
  | { status: 'not-found' | 'invalid' | 'unlocated' | 'unavailable' }
  | { status: 'forecast'; county: string; periods: Array<Period> }
  | { status: 'distance'; km: number; map?: string }

type Point = [number, number]
type Site = RepositorySite & { ownerId: string }

/** Read both current grants in one snapshot before any external lookup. A provider result never changes the saved point or fence. */
export async function readLocation(
  subject: string,
  input: LocationRequest,
  ports: {
    sites: (subject: string, ids: Array<string>) => Promise<ReadonlyMap<string, Site>>
    geocode: (address: string) => Promise<Point | undefined>
    reverse: (point: Point) => Promise<Array<string>>
    forecast: (county: string) => Promise<Array<Period>>
    map: (a: Point, b: Point) => Promise<string>
  },
): Promise<LocationResult> {
  const { repositoryId, ownerId, destination } = input
  if (destination?.repositoryId === repositoryId) return { status: 'invalid' }
  const sites = await ports.sites(
    subject,
    destination ? [repositoryId, destination.repositoryId] : [repositoryId],
  )
  const a = sites.get(repositoryId)
  const b = destination && sites.get(destination.repositoryId)
  if (a?.ownerId !== ownerId || (destination && b?.ownerId !== destination.ownerId))
    return { status: 'not-found' }
  const locate = async (site: Site) =>
    sitePoint(site) ?? (site.address ? ports.geocode(site.address) : undefined)
  try {
    if (!destination) {
      let county = forecastCounty(a.address ?? '')
      if (!county) {
        const point = await locate(a)
        if (point) {
          const matches = new Set((await ports.reverse(point)).map(forecastCounty).filter(Boolean))
          if (matches.size === 1) county = [...matches][0]
        }
      }
      if (!county) return { status: 'unlocated' }
      return { status: 'forecast', county, periods: await ports.forecast(county) }
    }
    if (!b) return { status: 'not-found' }
    const [from, to] = await Promise.all([locate(a), locate(b)])
    if (!from || !to) return { status: 'unlocated' }
    const km = distanceInKm(from, to)
    const map = await ports.map(from, to).catch(() => undefined)
    return { status: 'distance', km, ...(map && { map }) }
  } catch {
    return { status: 'unavailable' }
  }
}
