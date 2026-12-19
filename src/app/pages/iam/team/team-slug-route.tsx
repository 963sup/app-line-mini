import { createFileRoute, notFound } from '@tanstack/react-router'
import { parseSlug, parseUsername } from '../../../../contexts/governance/iam/contracts/client'
import { TeamAddress } from './team-address-navigation'

export const Route = createFileRoute('/_mini-app/$username/teams/$slug')({
  beforeLoad: ({ params }) => {
    if (!parseUsername(params.username) || !parseSlug(params.slug)) throw notFound()
  },
  component: SlugRoute,
})
function SlugRoute() {
  return <TeamAddress {...Route.useParams()} />
}
