import * as msg from '@/app/i18n/generated/messages.js'
import { profileRepositoryLinks } from './-profile-repository-links'
import { createFileRoute, Link } from '@tanstack/react-router'
import { CurrentProfilePage } from '../../../app/pages/profile/current-profile-page'

export const Route = createFileRoute('/_mini-app/profile/')({ component: RoutePage })

function RoutePage() {
  const search = Route.useSearch()
  const { workspace, team, tab } = search
  const navigate = Route.useNavigate()
  return (
    <CurrentProfilePage
      tab={tab}
      setting={search.setting}
      editStatus={search.status}
      dismissStatus={() =>
        void navigate({ replace: true, search: (previous) => ({ ...previous, status: undefined }) })
      }
      links={{
        overviewLinks: profileRepositoryLinks,
        navigation: (
          <>
            <Link to="/profile" search={{ tab: 'overview' }}>
              {msg.overview_nav()}
            </Link>
            <Link to="/profile" search={{ tab: 'repositories' }}>
              {msg.repositories()}
            </Link>
            <Link to="/profile" search={{ tab: 'projects' }}>
              {msg.projects_nav()}
            </Link>
            <Link to="/profile" search={{ tab: 'stars' }}>
              {msg.stars()}
            </Link>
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
          <Link to="/profile" search={{ tab: 'achievements' }}>
            {msg.achievements()}
          </Link>
        ),
        renderFollowTab: (list, count) => (
          <Link to="/profile" search={{ tab: list }}>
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
            <Link
              to="/repositories/$ownerId/$repositoryId"
              params={{ ownerId: repo.ownerId, repositoryId: repo.id }}
            >
              {repo.name}
            </Link>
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
        renderRepository: (ownerId, repo) => (
          <Link
            to="/repositories/$ownerId/$repositoryId"
            params={{ ownerId, repositoryId: repo.id }}
          >
            {repo.name}
          </Link>
        ),
      }}
    />
  )
}
