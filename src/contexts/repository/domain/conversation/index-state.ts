export function needsIndex(
  live: boolean,
  expires: number,
  now: number,
  version: number,
  indexed: unknown,
  format: unknown,
) {
  return live && expires > now && (indexed !== version || format !== 1)
}
