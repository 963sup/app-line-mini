import { Link } from '@tanstack/react-router'
import { usePublicAddress } from '../../../features/account/address-links/account-address-links.entry'
import { useMiniAppContext } from '../../../layouts/mini-app/mini-app-context.model'

export function renderTeamLink(organizationId: string, team: { id: string; name: string }) {
  return <TeamLink organizationId={organizationId} team={team} />
}

function TeamLink({
  organizationId,
  team,
}: {
  organizationId: string
  team: { id: string; name: string }
}) {
  const teamId = team.id.slice(organizationId.length + 1)
  const address = usePublicAddress(useMiniAppContext()?.account.id, {
    kind: 'Team',
    ownerId: organizationId,
    id: teamId,
  })
  return address?.slug ? (
    <Link
      to="/orgs/$username/teams/$slug"
      params={{ username: address.username, slug: address.slug }}
      search={{ workspace: undefined, team: undefined }}
    >
      {team.name}
    </Link>
  ) : (
    <Link
      to="/organizations/$organizationId/teams/$teamId/{-$teamPage}"
      params={{ organizationId, teamId, teamPage: undefined }}
    >
      {team.name}
    </Link>
  )
}
