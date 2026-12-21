import { createFileRoute, notFound } from '@tanstack/react-router'
import {
  parseSlug,
  parseUsername,
} from '../../../../../contexts/governance/contracts/organization-client.api'
import { TeamAddress } from './iam-team-address-navigation.view'

export const Route = createFileRoute('/_mini-app/$username/teams/$slug')({
  beforeLoad: ({ params }) => {
    if (!parseUsername(params.username) || !parseSlug(params.slug)) throw notFound()
  },
  component: SlugRoute,
})
function SlugRoute() {
  return <TeamAddress {...Route.useParams()} />
}
