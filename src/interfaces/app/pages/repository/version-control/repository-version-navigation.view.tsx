import {
  RepositoryNavLink,
  RepositoryTargetLink,
} from '../../../layouts/repository/repository-navigation-entry.view'
import * as msg from '@/interfaces/app/i18n/generated/messages.js'
import { GitPullRequest } from 'lucide-react'

type Params = { ownerId: string; repositoryId: string }
export function versionSearch(search: Record<string, unknown>): { branch?: string } {
  return {
    branch:
      typeof search.branch === 'string' && search.branch.length <= 128 ? search.branch : undefined,
  }
}

/** Only the router builds repository-relative links. Preserve the selected branch on each page. */
export function versionNavigation(params: Params) {
  return (branch: string) => (
    <>
      <RepositoryNavLink
        className="inline-flex items-center gap-1 text-sm hover:underline"
        to="/repositories/$ownerId/$repositoryId/content/documents"
        params={params}
        search={{ branch }}
      >
        {msg.browse_data_nav()}
      </RepositoryNavLink>
      <RepositoryNavLink
        className="inline-flex items-center gap-1 text-sm hover:underline"
        to="/repositories/$ownerId/$repositoryId/pulls"
        params={params}
        search={{ branch }}
      >
        <GitPullRequest className="size-4" aria-hidden="true" /> {msg.compare_pull_nav()}
      </RepositoryNavLink>
    </>
  )
}

export function renderVersionRepository(ownerId: string, repositoryId: string, label: string) {
  return (
    <RepositoryTargetLink
      className="break-words underline"
      to="/repositories/$ownerId/$repositoryId/content/documents"
      params={{ ownerId, repositoryId }}
      search={{}}
    >
      {label}
    </RepositoryTargetLink>
  )
}
