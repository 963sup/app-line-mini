import { createFileRoute } from '@tanstack/react-router'
import { TeamAddress } from './team-address-navigation'

export const Route = createFileRoute('/_mini-app/orgs/$username/teams/$slug')({ component: Page })
function Page() {
  return <TeamAddress {...Route.useParams()} />
}
