import { Link } from '@tanstack/react-router'
import type { OwnerAccountLinks } from '../../../app/pages/account/owner-account-page'

export function renderTeamLink(organizationId: string, team: { id: string; name: string }) {
  return (
    <Link
      to="/organizations/$organizationId/teams/$teamId/{-$teamPage}"
      params={{
        organizationId,
        teamId: team.id.slice(organizationId.length + 1),
        teamPage: undefined,
      }}
    >
      {team.name}
    </Link>
  )
}

export function ownerAccountLinks(id: string): OwnerAccountLinks {
  const tabClass = 'px-1.5 py-0.5 text-sm font-medium text-muted-foreground hover:text-foreground'
  return {
    repositories: (
      <Link
        className={tabClass}
        to="/repositories/$ownerId"
        params={{ ownerId: id }}
        search={{ workspace: id }}
      >
        Repositories
      </Link>
    ),
    projects: (
      <Link
        className={tabClass}
        to="/projects/$ownerId"
        params={{ ownerId: id }}
        search={{ workspace: id }}
      >
        Projects
      </Link>
    ),
    repository: (repositoryId, name) => (
      <Link to="/repositories/$ownerId/$repositoryId" params={{ ownerId: id, repositoryId }}>
        {name}
      </Link>
    ),
    enterpriseOverview: (section, count) => (
      <Link
        to="/enterprises/$enterpriseId"
        params={{ enterpriseId: id }}
        search={{ workspace: id, section }}
        className="rounded-lg border p-4 hover:underline"
      >
        {section === 'organizations' ? '可見組織' : '可見企業團隊'} · {count}
      </Link>
    ),
    organization: (organizationId, name) => (
      <Link
        to="/organizations/$organizationId"
        params={{ organizationId }}
        search={{ workspace: organizationId }}
      >
        {name}
      </Link>
    ),
    permissions: (people, current) => (
      <Link
        to="/organizations/$organizationId"
        params={{ organizationId: id }}
        search={{ workspace: id, section: 'people', people }}
        aria-current={current ? 'page' : undefined}
      >
        {people === 'members' ? 'Organization permissions' : 'Enterprise permissions'}
      </Link>
    ),
    manageRepository: (ownerId, repositoryId) => (
      <Link
        to="/repositories/$ownerId/$repositoryId/settings"
        params={{ ownerId, repositoryId }}
        search={{ panel: 'access' }}
      >
        {repositoryId}
      </Link>
    ),
    team: (team) => renderTeamLink(id, team),
  }
}
