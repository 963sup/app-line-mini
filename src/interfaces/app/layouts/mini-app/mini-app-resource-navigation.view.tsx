import { AccountLink, RepositoryLink } from './mini-app-address-navigation.view'
import { Link } from '@tanstack/react-router'
import type {
  GlobalResource,
  SearchHit,
} from '../../../../contexts/governance/contracts/iam-client.api'

export function renderResourceLink(
  hit: SearchHit | GlobalResource,
  { workspace, team }: { workspace?: string; team?: string },
) {
  switch (hit.kind) {
    case 'organization':
      return (
        <AccountLink
          kind="Organization"
          id={hit.id}
          fallback={
            <Link
              to="/organizations/$organizationId"
              params={{ organizationId: hit.id }}
              search={{ workspace: hit.id }}
            >
              {hit.title}
            </Link>
          }
        >
          {hit.title}
        </AccountLink>
      )
    case 'account':
      return (
        <AccountLink
          kind="User"
          id={hit.id}
          fallback={
            <Link
              to="/profile/$accountId"
              params={{ accountId: hit.id }}
              search={{ workspace, team }}
            >
              {hit.title}
            </Link>
          }
        >
          {hit.title}
        </AccountLink>
      )
    case 'repository':
      return (
        <RepositoryLink params={{ ownerId: hit.ownerId, repositoryId: hit.id }}>
          {hit.title}
        </RepositoryLink>
      )
    case 'issue':
      return (
        <RepositoryLink section="issues" params={hit}>
          {hit.title}
        </RepositoryLink>
      )
    case 'discussion':
      return (
        <RepositoryLink section="discussions" params={hit}>
          {hit.title}
        </RepositoryLink>
      )
    case 'project':
      return (
        <Link
          to="/projects/$ownerId/$projectNumber"
          params={{ ownerId: hit.ownerId, projectNumber: String(hit.number) }}
        >
          {hit.title}
        </Link>
      )
  }
}

export { AccountLink, RepositoryLink } from './mini-app-address-navigation.view'
export { itemLocation, publicItemLocation } from './mini-app-repository-item-location.model'
export { renderRosterIdentity } from './mini-app-address-navigation.view'
