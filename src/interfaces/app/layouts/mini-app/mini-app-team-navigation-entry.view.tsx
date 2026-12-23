import { isEnterpriseId } from '../../../../contexts/governance/contracts/organization-client.api'
import { Link } from '@tanstack/react-router'
import { usePublicAddress } from '../../features/account/address-links/account-address-links.entry'
import { useMiniAppContext } from './mini-app-context.model'

export function renderTeamLink(ownerId: string, team: { id: string; name: string }) {
  if (isEnterpriseId(ownerId))
    return (
      <Link
        {...teamLocation(ownerId, team.id.slice(ownerId.length + 1))}
        search={{ workspace: ownerId, team: undefined }}
      >
        {team.name}
      </Link>
    )
  return <TeamLink organizationId={ownerId} team={team} />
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
    <Link {...teamLocation(organizationId, teamId)}>{team.name}</Link>
  )
}

export function teamLocation(ownerId: string, teamId: string, page = 'members') {
  return isEnterpriseId(ownerId)
    ? ({
        to: '/enterprises/$enterpriseId/teams/$teamId/$teamPage',
        params: { enterpriseId: ownerId, teamId, teamPage: page },
      } as const)
    : ({
        to: '/organizations/$organizationId/teams/$teamId/{-$teamPage}',
        params: {
          organizationId: ownerId,
          teamId,
          teamPage: page === 'members' ? undefined : page,
        },
      } as const)
}
