/** Resolve disclosure before calculating offsets. Unnamed rows never carry a private identifier. */
export function communityPage(
  rows: ReadonlyArray<{ uid: string; count?: number }>,
  names: ReadonlyMap<string, string>,
  query: { page: number; per_page: number; anon?: boolean },
) {
  const start = (query.page - 1) * query.per_page
  const visible: Array<{ id: string; login: string; count?: number } | { count: number }> = []
  for (const row of rows) {
    const login = names.get(row.uid)
    if (login) visible.push({ id: row.uid, login, count: row.count })
    else if (query.anon && row.count !== undefined) visible.push({ count: row.count })
  }
  return visible.slice(start, start + query.per_page)
}
