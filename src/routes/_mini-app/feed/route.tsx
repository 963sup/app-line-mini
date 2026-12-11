import { lazy } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'

const FeedPage = lazy(async () => ({
  default: (await import('../../../app/pages/workspace/feed-page')).FeedPage,
}))

export const Route = createFileRoute('/_mini-app/feed')({
  validateSearch: (raw): { repo?: string } => ({
    repo: typeof raw.repo === 'string' && /^[^/]{1,512}$/.test(raw.repo) ? raw.repo : undefined,
  }),
  component: RoutePage,
})

function RoutePage() {
  const { repo } = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <FeedPage
      repositoryId={repo}
      onRepository={(repo) => void navigate({ search: (current) => ({ ...current, repo }) })}
      repositoryLink={(ownerId, repositoryId, name) => (
        <Link
          to="/repositories/$ownerId/$repositoryId"
          params={{ ownerId, repositoryId }}
          className="font-medium hover:underline"
        >
          {name}
        </Link>
      )}
    />
  )
}
