import {
  coordinates,
  distanceInKm,
} from '../../../../../contexts/collaboration/contracts/repository-client.api'
import type { RepositoryDirectoryEntry } from '../repository/repository-directory.view'

export type Point = {
  key: string
  id: string
  name: string
  label: string
  lat: number
  lng: number
  radius?: number
}
export function atlasPoints(rows: ReadonlyArray<RepositoryDirectoryEntry>): Array<Point> {
  return rows.flatMap((row) => {
    if (row.archived || row.summaryOnly) return []
    return [row, ...(row.additionalSites ?? [])].flatMap((site, index) => {
      const point = coordinates(site.addressCenter ?? site.address ?? '')
      if (!point || !site.address) return []
      const [lat, lng] = point
      return [
        {
          id: row.id,
          key: JSON.stringify([row.id, index, site.address, lat, lng]),
          name: row.name,
          label: site.address,
          lat,
          lng,
          radius: site.addressRadiusMeters,
        },
      ]
    })
  })
}
export function distance(a: Point, b: Point) {
  return distanceInKm([a.lat, a.lng], [b.lat, b.lng])
}
/** Bucket in three Cartesian dimensions so the date line is not a hard boundary. */
export function clusters(points: ReadonlyArray<Point>, scale: number) {
  const bins = new Map<string, Array<Point>>()
  for (const p of points) {
    const lat = (p.lat * Math.PI) / 180,
      lng = (p.lng * Math.PI) / 180
    const key = [Math.cos(lat) * Math.cos(lng), Math.cos(lat) * Math.sin(lng), Math.sin(lat)]
      .map((n) => Math.round(n * scale))
      .join('/')
    const group = bins.get(key)
    if (group) group.push(p)
    else bins.set(key, [p])
  }
  return Array.from(bins.values())
}
export type AtlasProps = {
  points: Array<Point>
  focus: Point
  choose: (points: Array<Point>) => void
}
