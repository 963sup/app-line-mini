import {
  RepositoryNavLink,
  useRepositoryNavigate,
} from '../../../layouts/repository/repository-navigation-entry.view'
import { RepositoryLink } from '../../../layouts/mini-app/mini-app-resource-navigation.view'
import * as navMsg from '@/interfaces/app/i18n/generated/messages.js'
import { createFileRoute } from '@tanstack/react-router'
import { RepositoryDiscussionsPage } from './repository-discussions.page'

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
  const navigate = useRepositoryNavigate(Route.useNavigate())
  return (
    <RepositoryDiscussionsPage
      renderThread={(number, title) => (
        <RepositoryLink section="discussions" params={{ ownerId, repositoryId, number }}>
          #{number} {title}
        </RepositoryLink>
      )}
      communityInsightsLink={
        <RepositoryNavLink
          to="/repositories/$ownerId/$repositoryId/insights/$section"
          params={{ ownerId, repositoryId, section: 'community' }}
        >
          {navMsg.community_insights_nav()}
        </RepositoryNavLink>
      }
      browse={{
        ...filters,
        update: (patch) => void navigate({ search: (current) => ({ ...current, ...patch }) }),
      }}
    />
  )
}
