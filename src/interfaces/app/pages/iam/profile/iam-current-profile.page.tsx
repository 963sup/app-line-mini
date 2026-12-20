import { RepositoryLink } from '../../../layouts/mini-app/mini-app-resource-navigation.view'
import { PublicAddress } from '../account/iam-public-address-navigation.view'
import * as msg from '@/interfaces/app/i18n/generated/messages.js'
import { profileRepositoryLinks } from './iam-profile-repository-navigation.view'
import { Link, getRouteApi } from '@tanstack/react-router'
import { useMiniAppContext } from '../../../layouts/mini-app/mini-app-context.model'

import MiniAppProfile from './iam-personal-profile.page'

const profileRoute = getRouteApi('/_mini-app/profile/')

export function CurrentProfilePage() {
  const search = profileRoute.useSearch()
  const { workspace, team, tab } = search
  const navigate = profileRoute.useNavigate()
  const session = useMiniAppContext()
  if (!session) return null

  return (
    <>
      <h1>{msg.profile()}</h1>
      <MiniAppProfile
        {...session}
        tab={tab}
        setting={search.setting}
        editStatus={search.status}
        dismissStatus={() =>
          void navigate({
            replace: true,
            search: (previous) => ({ ...previous, status: undefined }),
          })
        }
        links={{
          renderUsername: (username) => <PublicAddress username={username} />,
          overviewLinks: profileRepositoryLinks,
          navigation: (
            <>
              {(
                [
                  ['overview', msg.overview_nav()],
                  ['repositories', msg.repositories()],
                  ['projects', msg.projects_nav()],
                  ['stars', msg.stars()],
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
              <Link to="/gists">{msg.gists()}</Link>
              <Link to="/profile" search={{ workspace, team, tab: 'settings' }}>
                {msg.settings()}
              </Link>
            </>
          ),
          settings: (
            <nav aria-label={msg.personal_settings()} className="page-subnav">
              <Link
                to="/profile"
                search={{ workspace, team, tab: 'settings' }}
                activeOptions={{ exact: true, explicitUndefined: true }}
                aria-current={!search.setting ? 'page' : undefined}
              >
                {msg.general_nav()}
              </Link>
              <Link
                to="/profile"
                search={{ workspace, team, tab: 'settings', setting: 'integrations' }}
                aria-current={search.setting === 'integrations' ? 'page' : undefined}
              >
                {msg.integrations_nav()}
              </Link>
            </nav>
          ),
          achievementsLink: (
            <Link to="/profile" search={{ workspace, team, tab: 'achievements' }}>
              {msg.achievements()}
            </Link>
          ),
          renderFollowTab: (list, count) => (
            <Link to="/profile" search={{ workspace, team, tab: list }}>
              {list === 'following' ? msg.following_list() : msg.followers()} {count}
            </Link>
          ),
          renderPerson: (actor, person) =>
            person.id === actor ? (
              <Link to="/profile">{person.displayName}</Link>
            ) : (
              <Link to="/profile/$accountId" params={{ accountId: person.id }}>
                {person.displayName}
              </Link>
            ),
          renderOrganization: (organization) => (
            <Link
              to="/organizations/$organizationId"
              params={{ organizationId: organization.id }}
              search={{ workspace: organization.id, team: undefined }}
              className="break-words hover:underline"
            >
              {organization.name}
            </Link>
          ),
          stars: {
            filters: search,
            onFilter: (key, value) =>
              void navigate({
                search: (previous) => ({ ...previous, [key]: value || undefined }),
                replace: key === 'term',
                resetScroll: false,
              }),
            renderLink: (repo) => (
              <RepositoryLink params={{ ownerId: repo.ownerId, repositoryId: repo.id }}>
                {repo.name}
              </RepositoryLink>
            ),
          },
          projects: (ownerId) => ({
            renderProject: (number, title) => (
              <Link
                className="break-words font-semibold hover:underline"
                to="/projects/$ownerId/$projectNumber"
                params={{ ownerId, projectNumber: String(number) }}
              >
                {title}
              </Link>
            ),
            renderSettings: (number) => (
              <Link
                to="/projects/$ownerId/$projectNumber/settings"
                params={{ ownerId, projectNumber: String(number) }}
              >
                {msg.settings()}
              </Link>
            ),
          }),
          renderRepository: profileRepositoryLinks.renderRepository,
        }}
      />
    </>
  )
}
