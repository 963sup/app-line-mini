import { useRepositoryNavigate } from '../../../layouts/repository/repository-navigation-entry.view'
import { issueLinks } from './repository-issue-navigation.view'
import { createFileRoute } from '@tanstack/react-router'
import { issueViews } from '../../../../../contexts/collaboration/contracts/repository-client.api'
import type { IssueView } from '../../../../../contexts/collaboration/contracts/repository-client.api'
import { issueLabels } from '../../../layouts/repository/repository-issue-labels.model'
import { IssueWorkspacePage } from './repository-issue-workspace.page'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/issues/')({
  validateSearch: (raw): { view?: IssueView; state?: 'closed'; q?: string } => ({
    view: issueViews.find((id) => id !== 'all' && id === raw.view),
    state: raw.state === 'closed' ? 'closed' : undefined,
    q: typeof raw.q === 'string' ? raw.q.trim().slice(0, 128) || undefined : undefined,
  }),
  component: RoutePage,
})

function RoutePage() {
  const { view = 'all', state, q } = Route.useSearch()
  const navigate = useRepositoryNavigate(Route.useNavigate())
  return (
    <IssueWorkspacePage
      links={issueLinks(Route.useParams())}
      list={{
        view,
        heading: issueLabels[view](),
        closed: state === 'closed',
        term: q ?? '',
        onTerm: (term) =>
          void navigate({ search: (previous) => ({ ...previous, q: term || undefined }) }),
        onState: (closed) =>
          void navigate({
            search: (previous) => ({ ...previous, state: closed ? 'closed' : undefined }),
          }),
      }}
    />
  )
}
