import { RepositoryLink } from '../../../layouts/mini-app/mini-app-resource-navigation.view'
import { PublicAddress } from '../../../layouts/mini-app/mini-app-public-address-navigation-entry.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { renderTeamLink } from '../../../layouts/mini-app/mini-app-team-navigation-entry.view'
import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { isTeamId } from '../../../../../contexts/governance/contracts/organization-client.api'

import { TeamPage } from './iam-team.page'

const teamPages = ['members', 'repositories', 'children', 'settings'] as const

export const Route = createFileRoute(
  '/_mini-app/organizations/$organizationId/teams/$teamId/{-$teamPage}',
)({
  validateSearch: (raw): { setting?: 'integrations' } => ({
    setting: raw.setting === 'integrations' ? ('integrations' as const) : undefined,
  }),
  beforeLoad: ({ params }) => {
    if (
      !isTeamId(params.organizationId + '/' + params.teamId) ||
      (params.teamPage && !teamPages.some((page) => page === params.teamPage))
    )
      throw notFound()
  },
  component: RoutePage,
})

function RoutePage() {
  const { organizationId, teamId, teamPage = 'members' } = Route.useParams()
  const { setting } = Route.useSearch()
  const labels = {
    members: m.members,
    repositories: m.repositories,
    children: m.child_teams_nav,
    settings: m.settings,
  }
  return (
    <TeamPage
      id={organizationId}
      teamId={teamId}
      teamPage={teamPage}
      setting={setting}
      links={{
        slug: (username, slug) => (
          <PublicAddress username={username} collection="Team" slug={slug} />
        ),
        parent: (name) => (
          <Link
            to="/organizations/$organizationId"
            params={{ organizationId }}
            search={{ workspace: organizationId }}
          >
            {name}
          </Link>
        ),
        sections: teamPages.map((page) => (
          <Link
            key={page}
            to="/organizations/$organizationId/teams/$teamId/{-$teamPage}"
            params={{ organizationId, teamId, teamPage: page === 'members' ? undefined : page }}
            aria-current={page === teamPage ? 'page' : undefined}
          >
            {labels[page]()}
          </Link>
        )),
        settings: (
          <nav aria-label={m.settings()} className="page-subnav">
            <Link
              to="."
              search={{ setting: undefined }}
              activeOptions={{ exact: true, explicitUndefined: true }}
              aria-current={!setting ? 'page' : undefined}
            >
              {m.general_nav()}
            </Link>
            <Link
              to="."
              search={{ setting: 'integrations' }}
              aria-current={setting === 'integrations' ? 'page' : undefined}
            >
              {m.integrations_nav()}
            </Link>
          </nav>
        ),
        team: (team) => renderTeamLink(organizationId, team),
        manage: (
          <Link
            to="/organizations/$organizationId"
            params={{ organizationId }}
            search={{ workspace: organizationId, section: 'settings' }}
          >
            {m.manage_repository_team_grants()}
          </Link>
        ),
        repository: (repo) => (
          <RepositoryLink params={{ ownerId: organizationId, repositoryId: repo.id }}>
            {repo.name}
          </RepositoryLink>
        ),
      }}
    />
  )
}
