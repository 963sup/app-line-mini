import { createFileRoute, notFound } from '@tanstack/react-router'
import { TeamPage } from './iam-team.page'
import { teamSearch, validTeamPage } from './iam-team-sections.model'

export const Route = createFileRoute(
  '/_mini-app/organizations/$organizationId/teams/$teamId/{-$teamPage}',
)({
  validateSearch: teamSearch,
  beforeLoad: ({ params }) => {
    const { organizationId: id, teamId, teamPage = 'members' } = params
    if (!validTeamPage('Organization', id, teamId, teamPage)) throw notFound()
  },
  component: RoutePage,
})
function RoutePage() {
  const { organizationId: id, teamId, teamPage = 'members' } = Route.useParams()
  return (
    <TeamPage
      key={id + '/' + teamId}
      id={id}
      teamId={teamId}
      teamPage={teamPage}
      kind="Organization"
      setting={Route.useSearch().setting}
    />
  )
}
