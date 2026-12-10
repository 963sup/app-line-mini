import { Link } from '@tanstack/react-router'
import type { SearchHit } from '../../contexts/explore/contracts/client'

export function renderResourceLink(
  hit: SearchHit,
  { workspace, team }: { workspace?: string; team?: string },
) {
  switch (hit.kind) {
    case 'organization':
      return (
        <Link to="/" search={{ workspace: hit.id }}>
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
