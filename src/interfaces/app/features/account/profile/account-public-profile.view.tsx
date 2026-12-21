import { refreshFamilies } from '../../../query/query-refresh.model'
import { accountLookupOperations } from '../account-query-keys.model'
import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { ProfileStatusDisplay } from './account-profile-status.view'
import { Avatar, AvatarFallback, AvatarImage } from '@/interfaces/shadcn/components/ui/avatar'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import type { ReactNode } from 'react'
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import type {
  FollowList,
  PublicProfileSummary,
} from '../../../../../contexts/engagement/contracts/social-client.api'
import { run as readProfile } from '../../../../../contexts/engagement/adapters/inbound/functions/iam/profile/read-public-profile.functions'
import { run as setFollow } from '../../../../../contexts/engagement/adapters/inbound/functions/iam/follow/set-follow.functions'

const publicProfileKey = (subject: string) => [accountLookupOperations.profile, subject] as const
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
export function useOwnPublicProfile(accountId: string) {
  const cache = useQueryClient()
  const profileQuery = useQuery(profileOptions(accountId, accountId))
  const refreshProfile = () => refreshFamilies(cache, [publicProfileKey(accountId)])
  return { profileQuery, refreshProfile }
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
  renderTab?: (tab: FollowList) => ReactNode
}) {
  const query = useQuery(profileOptions(subject, profileId, tab)),
    cache = useQueryClient()
  const change = useMutation({
    mutationFn: async ({
      profileId: inputProfileId,
      following,
    }: {
      profileId: string
      following: boolean
    }) => {
      const result = await setFollow({ data: { subject, profileId: inputProfileId, following } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: () => refreshFamilies(cache, [publicProfileKey(subject)]),
  })
  if (query.isPending) return <p role="status">{m.loading_public_summary()}</p>
  if (query.isError)
    return <ReadFailure message={failureText(query.error)} onRetry={() => void query.refetch()} />
  if (!query.data) return <p>{m.user_not_found()}</p>
  const { profile, following, people } = query.data
  return (
    <section
      aria-label={!renderTab && tab ? m.following_list() : m.public_profile()}
      className="grid gap-3"
    >
      {renderTab && (
        <Avatar aria-hidden="true" className="size-24 md:size-40">
          {profile.avatarUrl && (
            <AvatarImage src={profile.avatarUrl} alt="" referrerPolicy="no-referrer" />
          )}
          <AvatarFallback className="text-3xl">{Array.from(profile.displayName)[0]}</AvatarFallback>
        </Avatar>
      )}
      <h2>
        {!renderTab && tab
          ? tab === 'following'
            ? m.following_list()
            : m.followers()
          : profile.displayName}
      </h2>
      {renderTab && <ProfileStatusDisplay status={profile.status} />}
      {profile.organizations?.length ? (
        <p>
          {m.organizations()} · {profile.organizations.join('、')}
        </p>
      ) : null}
      {profile.bio && renderTab && <p>{profile.bio}</p>}
      {profileId !== subject && (
        <Button
          disabled={change.isPending}
          onClick={() => change.mutate({ profileId, following: !following })}
        >
          {following ? m.unfollow() : m.follow()}
        </Button>
      )}
      {renderTab && (
        <nav aria-label={m.trace_relationships()} className="flex gap-3">
          {renderTab('following')}
          {renderTab('followers')}
        </nav>
      )}
      {tab &&
        (people.length ? (
          <ul>
            {people.map((p) => (
              <li key={p.id}>
                <Avatar aria-hidden="true" size="lg" className="inline-flex align-middle">
                  {p.avatarUrl && (
                    <AvatarImage src={p.avatarUrl} alt="" referrerPolicy="no-referrer" />
                  )}
                  <AvatarFallback>{Array.from(p.displayName)[0]}</AvatarFallback>
                </Avatar>
                {renderPerson(p)} <small>{p.id}</small>
                {(p.company || p.location) && (
                  <small>{[p.company, p.location].filter(Boolean).join(' · ')}</small>
                )}
                {p.bio && <p>{p.bio}</p>}
                {p.id !== subject && (
                  <Button
                    disabled={change.isPending}
                    onClick={() => change.mutate({ profileId: p.id, following: !p.viewerFollows })}
                  >
                    {p.viewerFollows ? m.unfollow() : m.follow()}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p>{tab === 'following' ? m.no_following() : m.no_followers()}</p>
        ))}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </section>
  )
}
