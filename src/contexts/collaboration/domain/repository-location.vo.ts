export function coordinates(text: string): [number, number] | undefined {
  const parts = text.split(',').map((part) => part.trim())
  if (parts.length !== 2 || parts.some((part) => !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(part)))
    return
  const [lat, lng] = parts.map(Number)
  if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return [lat, lng]
}

/** A saved point belongs to the repository. Only Activity interprets the optional radius. */
export type RepositorySite = Readonly<{ address?: string; addressCenter?: string }>

/** Support older repositories whose address itself is a coordinate pair. Never guess a fence center. */
export function sitePoint(site: RepositorySite) {
  return coordinates(site.addressCenter ?? site.address ?? '')
}

const counties =
  '臺北市 新北市 基隆市 桃園市 新竹市 新竹縣 苗栗縣 臺中市 彰化縣 南投縣 雲林縣 嘉義市 嘉義縣 臺南市 高雄市 屏東縣 宜蘭縣 花蓮縣 臺東縣 澎湖縣 金門縣 連江縣'.split(
    ' ',
  )

/** Accept Taiwan postal prefixes and normalize 台 only for matching the CWA county list. */
export function forecastCounty(address: string) {
  const text = address
    .replace(/\s/g, '')
    .replaceAll('台', '臺')
    .replace(/^(?:\d{3}(?:-?\d{2,3})?)?(?:臺灣(?:省)?)?/, '')
  return counties.find((county) => text.startsWith(county))
}

/** Great-circle distance in km for validated [latitude, longitude] pairs, never driving mileage. */
export function distanceInKm(a: [number, number], b: [number, number]) {
  const radians = Math.PI / 180
  // atan2 retains precision both near coincidence and near antipodal points.
  const from = a[0] * radians
  const to = b[0] * radians
  const delta = (b[1] - a[1]) * radians
  const east = Math.cos(to) * Math.sin(delta)
  const north = Math.cos(from) * Math.sin(to) - Math.sin(from) * Math.cos(to) * Math.cos(delta)
  const dot = Math.sin(from) * Math.sin(to) + Math.cos(from) * Math.cos(to) * Math.cos(delta)
  return 6371 * Math.atan2(Math.hypot(east, north), dot)
}
