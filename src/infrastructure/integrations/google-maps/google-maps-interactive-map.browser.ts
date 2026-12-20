import { clientEnv } from '../../../environments/environment-client.browser'

type Position = { lat: number; lng: number }
type InteractiveMap = {
  getZoom: () => number | undefined
  addListener: ((event: 'idle', callback: () => void) => { remove: () => void }) &
    MapSelectionListener
  getCenter: () => { toJSON: () => Position } | undefined
  fitBounds: (
    bounds: { north: number; south: number; east: number; west: number },
    padding: number,
  ) => void
  setCenter: (position: Position) => void
  setZoom: (zoom: number) => void
}
type MapSelectionListener = (
  event: 'click' | 'dragend',
  callback: (event: { latLng?: { toJSON: () => Position } }) => void,
) => { remove: () => void }
type MapsLibrary = {
  Circle: new (options: {
    map: InteractiveMap
    center: Position
    radius: number
    clickable: boolean
  }) => {
    setMap: (map: InteractiveMap | null) => void
  }
  Map: new (element: HTMLElement, options: { center: Position; zoom: number }) => InteractiveMap
}
type MapsWindow = Window & {
  google?: {
    maps?: {
      importLibrary: {
        (name: 'places'): Promise<{
          Place: {
            searchNearby: (request: {
              fields: Array<string>
              locationRestriction: { center: Position; radius: number }
              maxResultCount: number
            }) => Promise<{
              places: Array<{
                displayName?: string | null
                location?: { toJSON: () => Position } | null
              }>
            }>
          }
        }>
        (name: 'maps'): Promise<MapsLibrary>
        (name: 'geocoding'): Promise<{
          Geocoder: new () => {
            geocode: (request: { address: string }) => Promise<{
              results: Array<{
                formatted_address?: string
                geometry: { location: { toJSON: () => Position } }
              }>
            }>
          }
        }>
        (name: 'marker'): Promise<{
          Marker: new (options: {
            map: InteractiveMap
            position: Position
            label?: string
            title?: string
          }) => {
            addListener: (event: 'click', callback: () => void) => { remove: () => void }
            setMap: (map: InteractiveMap | null) => void
          }
        }>
      }
    }
  }
}

export async function searchMapAddress(address: string) {
  const maps = (window as MapsWindow).google?.maps
  if (!maps) return []
  const { Geocoder } = await maps.importLibrary('geocoding')
  const { results } = await new Geocoder().geocode({ address })
  return results.map(({ geometry, formatted_address }) => ({
    ...geometry.location.toJSON(),
    label: formatted_address || address,
  }))
}

export async function loadMapMarker() {
  return (window as MapsWindow).google?.maps?.importLibrary('marker')
}

export const browserKey = clientEnv('VITE_GOOGLE_MAPS_BROWSER_KEY')?.trim()
let mapsLibrary: Promise<MapsLibrary> | undefined

export function loadMaps(key: string, waitMs = 20_000) {
  const browser = window as MapsWindow
  mapsLibrary ??= new Promise<MapsLibrary>((resolve, reject) => {
    const existing = browser.google?.maps
    if (existing) {
      resolve(existing.importLibrary('maps'))
      return
    }

    const script = document.createElement('script')
    const url = new URL('https://maps.googleapis.com/maps/api/js')
    url.searchParams.set('key', key)
    script.src = url.href
    script.async = true
    script.onload = () => {
      const maps = browser.google?.maps
      if (maps) resolve(maps.importLibrary('maps'))
      else {
        script.remove()
        reject(new Error('Google 地圖初始化失敗'))
      }
    }
    script.onerror = () => {
      script.remove()
      reject(new Error('Google 地圖載入失敗'))
    }
    document.head.append(script)
  }).catch((error: unknown) => {
    mapsLibrary = undefined
    throw error
  })
  // A caller timing out cannot prove that the platform script stopped. Retain the
  // in-flight attempt, so another view never inserts a duplicate script.
  return waitForMaps(mapsLibrary, waitMs)
}

function waitForMaps<T>(pending: Promise<T>, waitMs: number) {
  return new Promise<T>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Google 地圖載入逾時')), waitMs)
    pending.then(resolve, reject).finally(() => clearTimeout(timeout))
  })
}

/** Request only names and positions after an explicit browser action. */
export function nearbyLandmarks(center: Position) {
  return waitForMaps(searchPlaces(center), 15000)
}

async function searchPlaces(center: Position) {
  const maps = (window as MapsWindow).google?.maps
  if (!maps) throw Error('Maps unavailable')
  const { Place } = await maps.importLibrary('places')
  const { places } = await Place.searchNearby({
    fields: ['displayName', 'location'],
    locationRestriction: { center, radius: 1000 },
    maxResultCount: 10,
  })
  return places.flatMap((place) => {
    const label = place.displayName?.trim()
    const point = place.location?.toJSON()
    if (
      !point ||
      !label ||
      label.length > 512 ||
      !Number.isFinite(point.lat) ||
      !Number.isFinite(point.lng) ||
      Math.abs(point.lat) > 90 ||
      Math.abs(point.lng) > 180
    )
      return []
    return [{ label, ...point }]
  })
}
