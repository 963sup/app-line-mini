/** A later intent or disposal invalidates all earlier device and geocoder callbacks. */
export function selectionSequence() {
  let generation = 0
  return () => {
    const id = ++generation
    return () => id === generation
  }
}
