import { renderTeamLink } from '../../../../-owner-account-links'
import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { isTeamId } from '../../../../../../../contexts/account/contracts/client'
import { teamPages } from '../../../../-team-sections'
import { TeamPage } from '../../../../../../../app/pages/account/team-page'

export const Route = createFileRoute(
  '/_mini-app/organizations/$organizationId/teams/$teamId/{-$teamPage}',
)({
  beforeLoad: ({ params }) => {
    if (
      !isTeamId(params.organizationId + '/' + params.teamId) ||
      (params.teamPage && !teamPages.some(([page]) => page === params.teamPage))
    )
      throw notFound()
  },
  component: RoutePage,
})

function RoutePage() {
  const { organizationId, teamId, teamPage = 'members' } = Route.useParams()
  return (
    <TeamPage
      id={organizationId}
      teamId={teamId}
      teamPage={teamPage}
      links={{
        parent: (name) => (
          <Link
            to="/organizations/$organizationId"
            params={{ organizationId }}
            search={{ workspace: organizationId }}
          >
            {name}
          </Link>
        ),
        sections: teamPages.map(([page, label]) => (
          <Link
            key={page}
            to="/organizations/$organizationId/teams/$teamId/{-$teamPage}"
            params={{ organizationId, teamId, teamPage: page === 'members' ? undefined : page }}
            aria-current={page === teamPage ? 'page' : undefined}
          >
            {label}
          </Link>
        )),
        team: (team) => renderTeamLink(organizationId, team),
        manage: (
          <Link
            to="/organizations/$organizationId"
            params={{ organizationId }}
            search={{ workspace: organizationId, section: 'settings' }}
          >
            管理 Repository 團隊授權
          </Link>
        ),
        repository: (repo) => (
          <Link
            to="/repositories/$ownerId/$repositoryId"
            params={{ ownerId: organizationId, repositoryId: repo.id }}
          >
            {repo.name}
          </Link>
        ),
      }}
    />
  )
}
