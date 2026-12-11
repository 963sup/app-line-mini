export function checkAttendanceRange(
  radius: number,
  distance: number | undefined,
  accuracy: number,
) {
  if (distance === undefined) return 'location-required'
  if (distance - accuracy > radius) return 'outside-geofence'
  if (distance + accuracy > radius) return 'location-inaccurate'
}
