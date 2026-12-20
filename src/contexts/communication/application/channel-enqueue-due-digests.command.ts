/** Each period is independently committed; the persistent cursor carries remaining work. */
export async function enqueueDueDigests<TLocation>(
  cutoff: number,
  due: (cutoff: number, limit: number) => Promise<Array<TLocation>>,
  commit: (location: TLocation, cutoff: number) => Promise<boolean>,
) {
  let queued = 0
  for (let page = 0; page < 3; page++) {
    const locations = await due(cutoff, 20)
    if (!locations.length) break
    for (const location of locations) if (await commit(location, cutoff)) queued++
  }
  return queued
}
