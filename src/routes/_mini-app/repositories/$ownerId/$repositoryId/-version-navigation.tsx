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
        Browse data
      </Link>
      <Link
        className="inline-flex items-center gap-1 text-sm hover:underline"
        to="/repositories/$ownerId/$repositoryId/content/branches"
        params={params}
        search={{ branch }}
      >
        <GitBranch className="size-4" aria-hidden="true" /> {branches} branches
      </Link>
      <Link
        className="inline-flex items-center gap-1 text-sm hover:underline"
        to="/repositories/$ownerId/$repositoryId/content/commits"
        params={params}
        search={{ branch }}
      >
        <History className="size-4" aria-hidden="true" /> {commits} commits
      </Link>
      <Link
        className="inline-flex items-center gap-1 text-sm hover:underline"
        to="/repositories/$ownerId/$repositoryId/pulls"
        params={params}
        search={{ branch }}
      >
        <GitPullRequest className="size-4" aria-hidden="true" /> Compare &amp; pull request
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
