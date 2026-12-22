import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { Link, getRouteApi } from '@tanstack/react-router'
import { Suspense } from 'react'
import { OwnerProjects } from '../../../features/project/owner-projects/project-owner-projects.entry'
import {
  ProfileRepositoryOverview,
  renderProfileRepositoryLink,
} from './iam-profile-repository-overview.view'
import { LineGroupNotifications } from '../../../features/interaction/interaction-public.entry'
import {
  DeleteAccount,
  EndSessions,
  SignOutButton,
} from '../../../features/iam/identity/iam-identity.entry'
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
import type { useMiniAppContext } from '../../../layouts/mini-app/mini-app-context.model'
import { RepositoryLink } from '../../../layouts/mini-app/mini-app-resource-navigation.view'
import { PublicAddress } from '../../../layouts/mini-app/mini-app-public-address-navigation-entry.view'

const profileRoute = getRouteApi('/_mini-app/profile/')

export function CurrentProfilePage({
  account,
  refreshSession,
  directory,
}: Pick<
  NonNullable<ReturnType<typeof useMiniAppContext>>,
  'account' | 'refreshSession' | 'directory'
>) {
  const search = profileRoute.useSearch()
  const { workspace, team, tab, setting, status: editStatus } = search
  const navigate = profileRoute.useNavigate()
  const { profileQuery, refreshProfile } = useOwnPublicProfile(account.id)
  const followTab = tab === 'following' || tab === 'followers' ? tab : undefined
  const publicProfile = (
    <PublicProfile
      key={account.id}
      subject={account.id}
      profileId={account.id}
      tab={followTab}
      renderPerson={(person) =>
        person.id === account.id ? (
          <Link to="/profile">{person.displayName}</Link>
        ) : (
          <Link to="/profile/$accountId" params={{ accountId: person.id }}>
            {person.displayName}
          </Link>
        )
      }
    />
  )

  const organizations =
    !directory?.isPlaceholderData && directory?.data?.state === 'ready'
      ? directory.data.accounts.filter((entry) => entry.kind === 'Organization')
      : []

  return (
    <>
      <h1>{m.profile()}</h1>
      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <PersonalProfile
          renderUsername={(username) => <PublicAddress username={username} />}
          account={account}
          statusEditor={
            editStatus && profileQuery.isPending ? null : (
              <ProfileStatusEditor
                key={JSON.stringify([account.id, Boolean(editStatus && profileQuery.data)])}
                initiallyOpen={Boolean(editStatus && profileQuery.data)}
                onDismiss={
                  editStatus
                    ? () =>
                        void navigate({
                          replace: true,
                          search: (previous) => ({ ...previous, status: undefined }),
                        })
                    : undefined
                }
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
          achievementsLink={
            <Link to="/profile" search={{ workspace, team, tab: 'achievements' }}>
              {m.achievements()}
            </Link>
          }
          showAchievementSummary={tab !== 'achievements'}
          followLinks={
            <>
              <Link to="/profile" search={{ workspace, team, tab: 'following' }}>
                {m.following_list()} {profileQuery.data?.followingCount ?? '…'}
              </Link>
              <Link to="/profile" search={{ workspace, team, tab: 'followers' }}>
                {m.followers()} {profileQuery.data?.followersCount ?? '…'}
              </Link>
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
                  <li key={organization.id}>
                    <Link
                      to="/organizations/$organizationId"
                      params={{ organizationId: organization.id }}
                      search={{ workspace: organization.id, team: undefined }}
                      className="break-words hover:underline"
                    >
                      {organization.name}
                    </Link>
                  </li>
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
            {(
              [
                ['overview', m.overview_nav()],
                ['repositories', m.repositories()],
                ['projects', m.projects_nav()],
                ['stars', m.stars()],
              ] as const
            ).map(([target, label]) => (
              <Link
                key={target}
                to="/profile"
                search={{ workspace, team, tab: target }}
                aria-current={
                  target === 'overview' && (!tab || tab === 'overview') ? 'page' : undefined
                }
              >
                {label}
              </Link>
            ))}
            <Link to="/gists">{m.gists()}</Link>
            <Link to="/profile" search={{ workspace, team, tab: 'settings' }}>
              {m.settings()}
            </Link>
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
                  <nav aria-label={m.personal_settings()} className="page-subnav">
                    <Link
                      to="/profile"
                      search={{ workspace, team, tab: 'settings' }}
                      activeOptions={{ exact: true, explicitUndefined: true }}
                      aria-current={!setting ? 'page' : undefined}
                    >
                      {m.general_nav()}
                    </Link>
                    <Link
                      to="/profile"
                      search={{ workspace, team, tab: 'settings', setting: 'integrations' }}
                      aria-current={setting === 'integrations' ? 'page' : undefined}
                    >
                      {m.integrations_nav()}
                    </Link>
                  </nav>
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
                          <DeleteAccount key={account.id} subject={account.id} />
                        </Suspense>
                      </>
                    )}
                  </div>
                </div>
              </section>
            ) : tab === 'stars' ? (
              <ProfileStars
                subject={account.id}
                filters={search}
                onFilter={(key, value) =>
                  void navigate({
                    search: (previous) => ({ ...previous, [key]: value || undefined }),
                    replace: key === 'term',
                    resetScroll: false,
                  })
                }
                renderLink={(repo) => (
                  <RepositoryLink params={{ ownerId: repo.ownerId, repositoryId: repo.id }}>
                    {repo.name}
                  </RepositoryLink>
                )}
              />
            ) : tab === 'projects' ? (
              <OwnerProjects
                ownerId={account.id}
                subject={account.id}
                heading="h2"
                renderProject={(number, title) => (
                  <Link
                    className="break-words font-semibold hover:underline"
                    to="/projects/$ownerId/$projectNumber"
                    params={{ ownerId: account.id, projectNumber: String(number) }}
                  >
                    {title}
                  </Link>
                )}
                renderSettings={(number) => (
                  <Link
                    to="/projects/$ownerId/$projectNumber/settings"
                    params={{ ownerId: account.id, projectNumber: String(number) }}
                  >
                    {m.settings()}
                  </Link>
                )}
              />
            ) : tab === 'repositories' ? (
              <section aria-label={m.personal_repositories()}>
                <h2 className="font-semibold">{m.repositories()}</h2>
                <RepositoryRows
                  subject={account.id}
                  renderLink={(repo) => renderProfileRepositoryLink(account.id, repo)}
                />
              </section>
            ) : (
              <>
                <ProfileRepositoryOverview subject={account.id} ownerId={account.id} />
                {publicProfile}
              </>
            )}
          </Suspense>
        </div>
      </div>
    </>
  )
}
