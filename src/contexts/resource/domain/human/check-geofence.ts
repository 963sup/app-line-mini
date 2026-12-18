export function checkGeofence(radius: number, distance: number | undefined, accuracy: number) {
  if (
    !Number.isSafeInteger(radius) ||
    radius <= 0 ||
    distance === undefined ||
    !Number.isFinite(distance) ||
    distance < 0 ||
    !Number.isFinite(accuracy) ||
    accuracy < 0
  )
    return 'location-required'
  if (distance - accuracy > radius) return 'outside-geofence'
  if (distance + accuracy > radius) return 'location-inaccurate'
}

export type FenceObservation = { radius: number; distance?: number }

/** An entire accuracy disk must fit one enabled fence. Unfenced sites never grant access. */
export function checkGeofences(fences: ReadonlyArray<FenceObservation>, accuracy: number) {
  if (!fences.length) return
  let uncertain = false
  let missing = false
  for (const { radius, distance } of fences) {
    const status = checkGeofence(radius, distance, accuracy)
    if (!status) return
    if (status === 'location-required') missing = true
    if (status === 'location-inaccurate') uncertain = true
  }
  if (missing) return 'location-required'
  return uncertain ? 'location-inaccurate' : 'outside-geofence'
}
