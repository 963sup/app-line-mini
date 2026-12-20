import { RepositoryLink } from '../../layouts/mini-app/mini-app-resource-navigation.view'
import { lazy } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context.model'

const FeedPage = lazy(async () => ({
  default: (await import('./global-feed.page')).FeedPage,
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
  const session = useMiniAppContext()
  if (!session) return null

  return (
    <FeedPage
      repositoryId={repo}
      onRepository={(nextRepo) =>
        void navigate({ search: (current) => ({ ...current, repo: nextRepo }) })
      }
      repositoryLink={(ownerId, repositoryId, name) => (
        <RepositoryLink params={{ ownerId, repositoryId }} className="font-medium hover:underline">
          {name}
        </RepositoryLink>
      )}
    />
  )
}
