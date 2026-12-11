import { lazy } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Button } from '@/shadcn/components/ui/button'

const FeedPage = lazy(async () => ({
  default: (await import('../../../app/pages/workspace/feed-page')).FeedPage,
}))

export const Route = createFileRoute('/_mini-app/feed')({
  validateSearch: (raw): { repo?: string; days?: 30 } => ({
    repo: typeof raw.repo === 'string' && /^[^/]{1,512}$/.test(raw.repo) ? raw.repo : undefined,
    days: raw.days === 30 ? 30 : undefined,
  }),
  component: RoutePage,
})

function RoutePage() {
  const { repo, days } = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <FeedPage
      filters={{ repo, days: days ?? 7 }}
      onFilters={({ repo, days }) =>
        void navigate({
          search: (current) => ({ ...current, repo, days: days === 30 ? 30 : undefined }),
        })
      }
      renderIssue={({ ownerId, repositoryId }, number) => (
        <Link
          to="/repositories/$ownerId/$repositoryId/issues/$issueNumber"
          params={{ ownerId, repositoryId, issueNumber: String(number) }}
          className="font-medium hover:underline"
        >
          Issue #{number}
        </Link>
      )}
      watchingLink={
        <Button
          nativeButton={false}
          variant="outline"
          render={<Link to="/notifications" search={{ panel: 'watching' }} />}
        >
          管理關注
        </Button>
      }
    />
  )
}
