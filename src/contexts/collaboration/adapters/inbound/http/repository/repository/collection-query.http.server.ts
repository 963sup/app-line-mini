export function pageOf<T>(
  rows: ReadonlyArray<T>,
  { page, per_page: size }: { page: number; per_page: number },
) {
  const start = (page - 1) * size
  return rows.slice(start, start + size)
}
export function collectionQuery(
  request: Request,
  params: { ownerId: string; repositoryId: string },
) {
  const q = new URL(request.url).searchParams
  const entries = Object.fromEntries(q)
  if (
    q.size !== Object.keys(entries).length ||
    Object.keys(entries).some((key) => Object.hasOwn(params, key))
  )
    throw Error('Ambiguous query')
  return { ...entries, ...params }
}
