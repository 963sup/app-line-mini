import * as navMsg from '@/app/i18n/generated/messages.js'
import { createFileRoute, Link } from '@tanstack/react-router'
import { RepositoryDiscussionsPage } from '../../../../../../app/pages/repository/discussions-page'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/discussions/')(
  {
    validateSearch: (raw) => ({
      ...(typeof raw.category === 'string' && raw.category && { category: raw.category }),
      ...(typeof raw.q === 'string' && raw.q && { q: raw.q.slice(0, 256) }),
      ...(raw.state === 'closed' && { state: 'closed' as const }),
      ...(raw.state === 'all' && { state: 'all' as const }),
      ...(raw.sort === 'newest' && { sort: 'newest' as const }),
    }),
    component: RoutePage,
  },
)

function RoutePage() {
  const { ownerId, repositoryId } = Route.useParams()
  const filters = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <RepositoryDiscussionsPage
      renderThread={(number, title) => (
        <Link
          to="/repositories/$ownerId/$repositoryId/discussions/$discussionNumber"
          params={{ ownerId, repositoryId, discussionNumber: String(number) }}
        >
          #{number} {title}
        </Link>
      )}
      communityInsightsLink={
        <Link
          to="/repositories/$ownerId/$repositoryId/insights/$section"
          params={{ ownerId, repositoryId, section: 'community' }}
        >
          {navMsg.community_insights_nav()}
        </Link>
      }
      browse={{
        ...filters,
        update: (patch) => void navigate({ search: (current) => ({ ...current, ...patch }) }),
      }}
    />
  )
}
