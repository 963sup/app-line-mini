import { issueLinks } from './-issue-links'
import { createFileRoute } from '@tanstack/react-router'
import { issueViews, type IssueView } from './-issue-views'
import { issueLabels } from './-issue-labels'
import { IssueListPage } from '../../../../../../app/pages/repository/issues-page'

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
  const navigate = Route.useNavigate()
  return (
    <IssueListPage
      links={issueLinks(Route.useParams())}
      view={view}
      heading={issueLabels[view]()}
      state={state}
      q={q}
      onTerm={(term) =>
        void navigate({ search: (previous) => ({ ...previous, q: term || undefined }) })
      }
      onState={(closed) =>
        void navigate({
          search: (previous) => ({ ...previous, state: closed ? 'closed' : undefined }),
        })
      }
    />
  )
}
