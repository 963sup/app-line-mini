import { createFileRoute, notFound } from '@tanstack/react-router'
import { TeamPage } from './iam-team.page'
import { teamSearch, validTeamPage } from './iam-team-sections.model'

export const Route = createFileRoute(
  '/_mini-app/enterprises/$enterpriseId/teams/$teamId/$teamPage',
)({
  validateSearch: teamSearch,
  beforeLoad: ({ params }) => {
    const { enterpriseId: id, teamId, teamPage } = params
    if (!validTeamPage('Enterprise', id, teamId, teamPage)) throw notFound()
  },
  component: RoutePage,
})
function RoutePage() {
  const { enterpriseId: id, teamId, teamPage } = Route.useParams()
  return (
    <TeamPage
      key={id + '/' + teamId}
      id={id}
      teamId={teamId}
      teamPage={teamPage}
      kind="Enterprise"
      setting={Route.useSearch().setting}
    />
  )
}
