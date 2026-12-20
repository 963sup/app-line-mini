export type SponsorProfile = Readonly<{ url: string; description: string }>
export type SponsorAccount = Readonly<{
  id: string
  name: string
  kind: 'User' | 'Organization'
  profile?: SponsorProfile
}>

/** Saving requires a live publication. Removing a stale bookmark is always allowed within quota. */
export function changeSavedSponsors(
  ids: ReadonlyArray<string>,
  accountId: string,
  saved: boolean,
  published: boolean,
) {
  if (saved && !published) return { status: 'not-found' } as const
  const next = new Set(ids)
  if (saved) next.add(accountId)
  else next.delete(accountId)
  if (next.size > 100) return { status: 'conflict', message: '最多可收藏 100 個贊助頁。' } as const
  return { status: 'ok', ids: [...next] } as const
}
