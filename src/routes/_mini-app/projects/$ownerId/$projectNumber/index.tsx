import * as m from '@/app/i18n/generated/messages.js'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ProjectItemsPage } from '../../../../../app/pages/project/project-items-page'

export const Route = createFileRoute('/_mini-app/projects/$ownerId/$projectNumber/')({
  validateSearch: (
    search: Record<string, unknown>,
  ): { item?: string; filter?: string; archived?: boolean } => ({
    archived: search.archived === true ? true : undefined,
    item: typeof search.item === 'string' ? search.item : undefined,
    filter: typeof search.filter === 'string' ? search.filter : undefined,
  }),
  component: RoutePage,
})

function RoutePage() {
  const params = Route.useParams()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <ProjectItemsPage
      renderItem={(item) => (
        <Link
          to="/projects/$ownerId/$projectNumber"
          params={params}
          search={{ ...search, item: item.id }}
        >
          {item.title}
        </Link>
      )}
      renderSource={(item) => (
        <Link
          to="/repositories/$ownerId/$repositoryId/issues/$issueNumber"
          params={{
            ownerId: item.repositoryOwnerId,
            repositoryId: item.repositoryId,
            issueNumber: String(item.number),
          }}
        >
          {item.repositoryName} #{item.number}
        </Link>
      )}
      closeDetail={
        <Link
          to="/projects/$ownerId/$projectNumber"
          params={params}
          search={{ ...search, item: undefined }}
        >
          {m.close_details()}
        </Link>
      }
      archiveLink={
        <Link
          to="/projects/$ownerId/$projectNumber"
          params={params}
          search={{ archived: search.archived ? undefined : true }}
        >
          {search.archived ? m.view_all_items() : m.view_archived_items_alt()}
        </Link>
      }
      params={params}
      search={search}
      onCreated={(id) => void navigate({ search: { item: id } })}
      onFilter={(filter) =>
        void navigate({ search: { ...search, filter: filter || undefined }, replace: true })
      }
    />
  )
}
