import * as msg from '@/app/i18n/generated/messages.js'
import { Link } from '@tanstack/react-router'
import { GitBranch, History, GitPullRequest } from 'lucide-react'

type Params = { ownerId: string; repositoryId: string }
export function versionSearch(search: Record<string, unknown>): { branch?: string } {
  return {
    branch:
      typeof search.branch === 'string' && search.branch.length <= 128 ? search.branch : undefined,
  }
}

/** Only the router builds repository-relative links. Preserve the selected branch on each page. */
export function versionNavigation(params: Params) {
  return (branch: string, branches: number, commits: number) => (
    <>
      <Link
        className="inline-flex items-center gap-1 text-sm hover:underline"
        to="/repositories/$ownerId/$repositoryId/content/files"
        params={params}
        search={{ branch }}
      >
        {msg.browse_data_nav()}
      </Link>
      <Link
        className="inline-flex items-center gap-1 text-sm hover:underline"
        to="/repositories/$ownerId/$repositoryId/content/branches"
        params={params}
        search={{ branch }}
      >
        <GitBranch className="size-4" aria-hidden="true" />{' '}
        {msg.branches_count_nav({ count: branches })}
      </Link>
      <Link
        className="inline-flex items-center gap-1 text-sm hover:underline"
        to="/repositories/$ownerId/$repositoryId/content/commits"
        params={params}
        search={{ branch }}
      >
        <History className="size-4" aria-hidden="true" />{' '}
        {msg.commits_count_nav({ count: commits })}
      </Link>
      <Link
        className="inline-flex items-center gap-1 text-sm hover:underline"
        to="/repositories/$ownerId/$repositoryId/pulls"
        params={params}
        search={{ branch }}
      >
        <GitPullRequest className="size-4" aria-hidden="true" /> {msg.compare_pull_nav()}
      </Link>
    </>
  )
}

export function renderVersionRepository(ownerId: string, repositoryId: string, label: string) {
  return (
    <Link
      className="break-words underline"
      to="/repositories/$ownerId/$repositoryId/content/files"
      params={{ ownerId, repositoryId }}
      search={{}}
    >
      {label}
    </Link>
  )
}
