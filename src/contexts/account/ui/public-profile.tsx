import { failureText } from '../../../integrations/http/failure-text'
import type { ReactNode } from 'react'
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../shadcn/components/ui/button'
import type { PublicProfileSummary } from '../contracts/index'
import type { FollowList } from '../application/ports/out/read-public-profile'
import { run as readProfile } from '../adapters/in/read-public-profile.functions'
import { run as setFollow } from '../adapters/in/set-follow.functions'
export const publicProfileKey = (subject: string) => ['account.public-profile', subject] as const
function profileOptions(subject: string, profileId: string, tab?: FollowList) {
  return queryOptions({
    queryKey: [...publicProfileKey(subject), profileId, tab ?? null],
    queryFn: async ({ signal }) => {
      const result = await readProfile({ data: { subject, profileId, tab }, signal })
      if (result.status === 'not-found') return null
      if (result.status !== 'ok') throw result
      return result
    },
  })
}
export function PublicProfile({
  subject,
  profileId,
  tab,
  renderPerson,
  renderTab,
}: {
  subject: string
  profileId: string
  tab?: FollowList
  renderPerson: (p: PublicProfileSummary) => ReactNode
  renderTab: (tab: FollowList) => ReactNode
}) {
  const query = useQuery(profileOptions(subject, profileId, tab)),
    cache = useQueryClient()
  const change = useMutation({
    mutationFn: async (following: boolean) => {
      const result = await setFollow({ data: { subject, profileId, following } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: publicProfileKey(subject) }),
  })
  if (query.isPending) return <p role="status">載入公開摘要…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)} <Button onClick={() => void query.refetch()}>重試</Button>
      </p>
    )
  if (!query.data) return <p>找不到使用者。</p>
  const { profile, following, people } = query.data
  return (
    <section aria-label="公開個人檔案" className="grid gap-3">
      <h2>{profile.displayName}</h2>
      {profileId !== subject && (
        <Button disabled={change.isPending} onClick={() => change.mutate(!following)}>
          {following ? '取消追蹤' : '追蹤'}
        </Button>
      )}
      <nav aria-label="追蹤關係" className="flex gap-3">
        {renderTab('following')}
        {renderTab('followers')}
      </nav>
      {tab &&
        (people.length ? (
          <ul>
            {people.map((p) => (
              <li key={p.id}>{renderPerson(p)}</li>
            ))}
          </ul>
        ) : (
          <p>{tab === 'following' ? '尚未追蹤其他人。' : '目前沒有追蹤者。'}</p>
        ))}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </section>
  )
}
