export function coordinates(text: string): [number, number] | undefined {
  const parts = text.split(',').map((part) => part.trim())
  if (parts.length !== 2 || parts.some((part) => !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(part)))
    return
  const [lat, lng] = parts.map(Number)
  if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return [lat, lng]
}

export function distanceInKm(a: [number, number], b: [number, number]) {
  const radians = Math.PI / 180
  const h =
    Math.sin(((b[0] - a[0]) * radians) / 2) ** 2 +
    Math.cos(a[0] * radians) *
      Math.cos(b[0] * radians) *
      Math.sin(((b[1] - a[1]) * radians) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))))
}
