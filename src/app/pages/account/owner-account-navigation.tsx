import { RepositoryTargetLink } from '../../layouts/repository/repository-navigation-entry'
import { RepositoryLink } from '../../layouts/mini-app/resource-navigation'
import { renderTeamLink } from '../team/team-navigation'
import { PublicAddress } from './public-address-navigation'
import * as msg from '@/app/i18n/generated/messages.js'
import { Link } from '@tanstack/react-router'
import type { OwnerAccountLinks } from './owner-account-page'

export function ownerAccountLinks(id: string): OwnerAccountLinks {
  const tabClass = 'px-1.5 py-0.5 text-sm font-medium text-muted-foreground hover:text-foreground'
  return {
    renderUsername: (username) => <PublicAddress username={username} />,
    repositories: (
      <Link
        className={tabClass}
        to="/repositories/$ownerId"
        params={{ ownerId: id }}
        search={{ workspace: id }}
      >
        {msg.repositories()}
      </Link>
    ),
    projects: (
      <Link
        className={tabClass}
        to="/projects/$ownerId"
        params={{ ownerId: id }}
        search={{ workspace: id }}
      >
        {msg.projects_nav()}
      </Link>
    ),
    repository: (repositoryId, name) => (
      <RepositoryLink params={{ ownerId: id, repositoryId }}>{name}</RepositoryLink>
    ),
    enterpriseOverview: (section, count) => (
      <Link
        to="/enterprises/$enterpriseId"
        params={{ enterpriseId: id }}
        search={{ workspace: id, section }}
        className="ui-panel-spacious hover:underline"
      >
        {section === 'organizations' ? msg.visible_organizations() : msg.visible_enterprise_teams()}{' '}
        · {count}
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
        {people === 'members'
          ? msg.organization_permissions_nav()
          : msg.enterprise_permissions_nav()}
      </Link>
    ),
    manageRepository: (ownerId, repositoryId) => (
      <RepositoryTargetLink
        to="/repositories/$ownerId/$repositoryId/settings"
        params={{ ownerId, repositoryId }}
        search={{ panel: 'access' }}
      >
        {repositoryId}
      </RepositoryTargetLink>
    ),
    team: (team) => renderTeamLink(id, team),
  }
}
