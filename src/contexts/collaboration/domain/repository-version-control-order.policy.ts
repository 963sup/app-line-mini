export function orderedPulls<
  T extends {
    request: {
      number: number
      state: string
      createdAt: number
      updatedAt?: number
      comments?: ReadonlyArray<unknown>
    }
  },
>(
  rows: ReadonlyArray<T>,
  { sort = 'created', direction }: { sort?: string; direction?: 'asc' | 'desc' },
  now: number,
) {
  const cutoff = new Date(now)
  const day = cutoff.getUTCDate()
  cutoff.setUTCDate(1)
  cutoff.setUTCMonth(cutoff.getUTCMonth() - 1)
  cutoff.setUTCDate(
    Math.min(
      day,
      new Date(Date.UTC(cutoff.getUTCFullYear(), cutoff.getUTCMonth() + 1, 0)).getUTCDate(),
    ),
  )
  const since = cutoff.getTime()
  const sign = (direction ?? (sort === 'created' ? 'desc' : 'asc')) === 'asc' ? 1 : -1
  const updated = (r: T['request']) => r.updatedAt ?? r.createdAt
  const value = (r: T['request']) =>
    sort === 'popularity'
      ? (r.comments?.length ?? 0)
      : sort === 'updated'
        ? updated(r)
        : r.createdAt
  return rows
    .filter(
      ({ request: r }) =>
        sort !== 'long-running' ||
        (r.state === 'open' && r.createdAt < since && updated(r) >= since && updated(r) <= now),
    )
    .sort(({ request: a }, { request: b }) => sign * (value(a) - value(b)) || a.number - b.number)
}

export function orderedForks<T extends { repositoryId: string; createdAt: number; stars?: number }>(
  rows: ReadonlyArray<T>,
  sort: string,
) {
  const score = (row: T) => {
    if (sort === 'newest') return -row.createdAt
    if (sort === 'oldest') return row.createdAt
    if (row.stars === undefined) throw Error('Missing authorized fork popularity')
    return -row.stars
  }
  return [...rows].sort(
    (a, b) => score(a) - score(b) || a.repositoryId.localeCompare(b.repositoryId),
  )
}
