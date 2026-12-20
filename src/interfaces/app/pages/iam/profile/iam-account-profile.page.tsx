import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { ProfileRepositoryOverview } from './iam-profile-repository-overview.view'
import type { ProfileRepositoryLinks } from './iam-profile-repository-overview.view'
import { Suspense } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import { ProfileStars } from '../../../features/repository/profile/repository-profile.entry'
import { PublicProfile } from '../../../features/account/public-profile/account-public-profile.entry'
import { useMiniAppContext } from '../../../layouts/mini-app/mini-app-context.model'

export function AccountProfilePage({
  accountId,
  tab,
  overviewLinks,
  overviewLink,
  starsLink,
  gistsLink,
  stars,
  renderPerson,
  renderTab,
}: {
  accountId: string
  tab?: string
  overviewLinks: ProfileRepositoryLinks
  overviewLink: ReactNode
  starsLink: ReactNode
  gistsLink: ReactNode
  stars: Pick<ComponentProps<typeof ProfileStars>, 'filters' | 'onFilter' | 'renderLink'>
  renderPerson: (
    actor: string,
    person: Parameters<ComponentProps<typeof PublicProfile>['renderPerson']>[0],
  ) => ReactNode
  renderTab: ComponentProps<typeof PublicProfile>['renderTab']
}) {
  const session = useMiniAppContext()
  if (!session) return null
  return (
    <>
      <h1>{m.profile()}</h1>
      <nav className="resource-tabs" aria-label={m.personal_resources()}>
        {overviewLink}
        {starsLink}
        {gistsLink}
      </nav>
      {(!tab || tab === 'overview') && (
        <ProfileRepositoryOverview
          subject={session.account.id}
          ownerId={accountId}
          links={overviewLinks}
        />
      )}
      {tab === 'stars' && (
        <Suspense fallback={<p role="status">{m.loading_stars()}</p>}>
          <ProfileStars
            key={accountId}
            subject={session.account.id}
            profileId={accountId}
            {...stars}
          />
        </Suspense>
      )}
      <PublicProfile
        key={accountId}
        subject={session.account.id}
        profileId={accountId}
        tab={tab === 'following' || tab === 'followers' ? tab : undefined}
        renderPerson={(person) => renderPerson(session.account.id, person)}
        renderTab={renderTab}
      />
    </>
  )
}
