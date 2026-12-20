import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { OwnerProjects } from '../../../features/project/owner-projects/project-owner-projects.entry'
import { ProfileRepositoryOverview } from './iam-profile-repository-overview.view'
import type { ProfileRepositoryLinks } from './iam-profile-repository-overview.view'
import { Suspense } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import { LineGroupNotifications } from '../../../features/interaction/interaction-public.entry'
import { EndSessions, SignOutButton } from '../../../features/iam/identity/iam-identity.entry'
import {
  ProfileStars,
  RepositoryRows,
} from '../../../features/repository/profile/repository-profile.entry'
import {
  Achievements,
  PersonalProfile,
  ProfileStatusEditor,
  PublicProfile,
  useOwnPublicProfile,
} from '../../../features/account/profile-view/account-profile-view.entry'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useMiniAppContext } from '../../../layouts/mini-app/mini-app-context.model'

type ProfileProps = Pick<
  NonNullable<ReturnType<typeof useMiniAppContext>>,
  'account' | 'refreshSession'
>

interface PersonalProfileNavigation {
  renderUsername: (name: string) => ReactNode
  overviewLinks: ProfileRepositoryLinks
  navigation: ReactNode
  settings: ReactNode
  achievementsLink: ReactNode
  renderFollowTab: (list: 'following' | 'followers', count: number | string) => ReactNode
  renderPerson: (
    actor: string,
    person: Parameters<ComponentProps<typeof PublicProfile>['renderPerson']>[0],
  ) => ReactNode
  renderOrganization: (organization: { id: string; name: string }) => ReactNode
  stars: Pick<ComponentProps<typeof ProfileStars>, 'filters' | 'onFilter' | 'renderLink'>
  projects: (
    ownerId: string,
  ) => Pick<ComponentProps<typeof OwnerProjects>, 'renderProject' | 'renderSettings'>
  renderRepository: (ownerId: string, repo: { id: string; name: string }) => ReactNode
}

export default function PersonalProfilePage({
  account,
  refreshSession,
  tab,
  setting,
  links,
  editStatus,
  dismissStatus,
}: ProfileProps & {
  tab?:
    | 'overview'
    | 'repositories'
    | 'projects'
    | 'following'
    | 'followers'
    | 'stars'
    | 'achievements'
    | 'settings'
  setting?: 'integrations'
  links: PersonalProfileNavigation
  editStatus?: boolean
  dismissStatus?: () => void
}) {
  const { profileQuery, refreshProfile } = useOwnPublicProfile(account.id)
  const directory = useMiniAppContext()?.directory
  const followTab = tab === 'following' || tab === 'followers' ? tab : undefined
  const renderFollowTab = (list: 'following' | 'followers') =>
    links.renderFollowTab(
      list,
      profileQuery.data?.[list === 'following' ? 'followingCount' : 'followersCount'] ?? '…',
    )
  const publicProfile = (
    <PublicProfile
      key={account.id}
      subject={account.id}
      profileId={account.id}
      tab={followTab}
      renderPerson={(person) => links.renderPerson(account.id, person)}
    />
  )

  const organizations =
    !directory?.isPlaceholderData && directory?.data?.state === 'ready'
      ? directory.data.accounts.filter((entry) => entry.kind === 'Organization')
      : []

  return (
    <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <PersonalProfile
        renderUsername={links.renderUsername}
        account={account}
        statusEditor={
          editStatus && profileQuery.isPending ? null : (
            <ProfileStatusEditor
              key={JSON.stringify([account.id, Boolean(editStatus && profileQuery.data)])}
              initiallyOpen={Boolean(editStatus && profileQuery.data)}
              onDismiss={editStatus ? dismissStatus : undefined}
              subject={account.id}
              status={profileQuery.data?.profile.status}
              ready={Boolean(profileQuery.data)}
              organizations={organizations}
              refresh={refreshProfile}
            />
          )
        }
        details={profileQuery.data?.profile}
        bio={profileQuery.data ? (profileQuery.data.profile.bio ?? '') : undefined}
        achievementsLink={links.achievementsLink}
        showAchievementSummary={tab !== 'achievements'}
        followLinks={
          <>
            {renderFollowTab('following')}
            {renderFollowTab('followers')}
          </>
        }
        organizations={
          directory?.isError ? (
            <p role="alert">{failureText(directory.error)}</p>
          ) : directory?.isPending || directory?.isPlaceholderData ? (
            <p role="status">{m.loading_organizations()}</p>
          ) : organizations.length ? (
            <ul className="grid gap-1">
              {organizations.map((organization) => (
                <li key={organization.id}>{links.renderOrganization(organization)}</li>
              ))}
            </ul>
          ) : directory?.data?.state === 'ready' ? (
            <p>{m.no_joined_organization()}</p>
          ) : null
        }
        onNameChange={() => {
          refreshSession()
          void refreshProfile()
        }}
      />
      <div className="grid min-w-0 grid-cols-1 content-start gap-3">
        <nav aria-label={m.personal_resources()} className="flex flex-wrap gap-4">
          {links.navigation}
        </nav>
        <Suspense fallback={<p role="status">{m.loading()}</p>}>
          {followTab ? (
            publicProfile
          ) : tab === 'achievements' ? (
            <Achievements uid={account.id} />
          ) : tab === 'settings' ? (
            <section className="min-w-0 grid gap-3">
              <h2 className="font-semibold">{m.account_settings()}</h2>
              <div className="page-split">
                {links.settings}
                <div className="grid min-w-0 gap-4">
                  {setting === 'integrations' ? (
                    <Suspense fallback={null}>
                      <LineGroupNotifications
                        key={account.id}
                        id="line-group-settings"
                        resource={{ kind: 'User', id: account.id }}
                        subject={account.id}
                      />
                    </Suspense>
                  ) : (
                    <>
                      <SignOutButton />
                      <Suspense fallback={null}>
                        <EndSessions />
                      </Suspense>
                    </>
                  )}
                </div>
              </div>
            </section>
          ) : tab === 'stars' ? (
            <ProfileStars subject={account.id} {...links.stars} />
          ) : tab === 'projects' ? (
            <OwnerProjects
              ownerId={account.id}
              subject={account.id}
              heading="h2"
              {...links.projects(account.id)}
            />
          ) : tab === 'repositories' ? (
            <section aria-label={m.personal_repositories()}>
              <h2 className="font-semibold">{m.repositories()}</h2>
              <RepositoryRows
                subject={account.id}
                renderLink={(repo) => links.renderRepository(account.id, repo)}
              />
            </section>
          ) : (
            <>
              <ProfileRepositoryOverview
                subject={account.id}
                ownerId={account.id}
                links={links.overviewLinks}
              />
              {publicProfile}
            </>
          )}
        </Suspense>
      </div>
    </div>
  )
}
