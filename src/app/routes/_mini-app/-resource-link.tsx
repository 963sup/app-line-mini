import { Link } from '@tanstack/react-router'
import type { GlobalResource, SearchHit } from '../../../contexts/explore/contracts/client'

export function renderResourceLink(
  hit: SearchHit | GlobalResource,
  { workspace, team }: { workspace?: string; team?: string },
) {
  switch (hit.kind) {
    case 'organization':
      return (
        <Link
          to="/organizations/$organizationId"
          params={{ organizationId: hit.id }}
          search={{ workspace: hit.id }}
        >
          {hit.title}
        </Link>
      )
    case 'account':
      return (
        <Link to="/profile/$accountId" params={{ accountId: hit.id }} search={{ workspace, team }}>
          {hit.title}
        </Link>
      )
    case 'repository':
      return (
        <Link
          to="/repositories/$ownerId/$repositoryId"
          params={{ ownerId: hit.ownerId, repositoryId: hit.id }}
        >
          {hit.title}
        </Link>
      )
    case 'issue':
      return (
        <Link
          to="/repositories/$ownerId/$repositoryId/issues/$issueNumber"
          params={{
            ownerId: hit.ownerId,
            repositoryId: hit.repositoryId,
            issueNumber: String(hit.number),
          }}
        >
          {hit.title}
        </Link>
      )
    case 'discussion':
      return (
        <Link
          to="/repositories/$ownerId/$repositoryId/discussions/$discussionNumber"
          params={{
            ownerId: hit.ownerId,
            repositoryId: hit.repositoryId,
            discussionNumber: String(hit.number),
          }}
        >
          {hit.title}
        </Link>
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
