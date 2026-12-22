import { useMiniAppContext } from '../../../layouts/mini-app/mini-app-context.model'
import { usePublicAddress } from '../../../features/account/address-links/account-address-links.entry'
import { isOrganizationId } from '../../../../../contexts/governance/contracts/organization-client.api'

import { RepositoryTargetLink } from '../../../layouts/repository/repository-navigation-entry.view'
import { RepositoryLink } from '../../../layouts/mini-app/mini-app-resource-navigation.view'
import { renderTeamLink } from '../../../layouts/mini-app/mini-app-team-navigation-entry.view'
import { PublicAddress } from '../../../layouts/mini-app/mini-app-public-address-navigation-entry.view'
import * as msg from '@/interfaces/app/i18n/generated/messages.js'
import { Link } from '@tanstack/react-router'
import type { OwnerAccountLinks } from './iam-owner-account.page'

function NamedProject({ id, number, title }: { id: string; number: number; title: string }) {
  const address = usePublicAddress(useMiniAppContext()?.account.id, { kind: 'Organization', id })
  return address ? (
    <Link
      to="/orgs/$username/projects/$projectNumber"
      params={{ username: address.username, projectNumber: String(number) }}
    >
      {title}
    </Link>
  ) : (
    <Link
      to="/projects/$ownerId/$projectNumber"
      params={{ ownerId: id, projectNumber: String(number) }}
      search={{ workspace: id }}
    >
      {title}
    </Link>
  )
}
export function ownerAccountLinks(id: string): OwnerAccountLinks {
  return {
    renderUsername: (username) => <PublicAddress username={username} />,
    project: (number, title) =>
      isOrganizationId(id) ? (
        <NamedProject id={id} number={number} title={title} />
      ) : (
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
