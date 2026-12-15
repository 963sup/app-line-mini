import { RepositoryTargetLink } from '../../layouts/repository/repository-navigation-entry'
import { RepositoryLink } from '../../layouts/mini-app/resource-navigation'
import { renderTeamLink } from '../team/team-navigation'
import { PublicAddress } from './public-address-navigation'
import * as msg from '@/app/i18n/generated/messages.js'
import { Link } from '@tanstack/react-router'
import type { OwnerAccountLinks } from './owner-account-page'

export function ownerAccountLinks(id: string): OwnerAccountLinks {
  return {
    renderUsername: (username) => <PublicAddress username={username} />,
    project: (number, title) => (
      <Link
        to="/projects/$ownerId/$projectNumber"
        params={{ ownerId: id, projectNumber: String(number) }}
        search={{ workspace: id }}
      >
        {title}
      </Link>
    ),
    projectSettings: (number) => (
      <Link
        to="/projects/$ownerId/$projectNumber/settings"
        params={{ ownerId: id, projectNumber: String(number) }}
        search={{ workspace: id }}
      >
        {msg.settings()}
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
