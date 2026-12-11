export { coordinates } from '../../../core/resource/coordinates.ts'

export function distanceInKm(a: [number, number], b: [number, number]) {
  const radians = Math.PI / 180
  const h =
    Math.sin(((b[0] - a[0]) * radians) / 2) ** 2 +
    Math.cos(a[0] * radians) *
      Math.cos(b[0] * radians) *
      Math.sin(((b[1] - a[1]) * radians) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))))
}
