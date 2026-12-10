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
          關閉詳情
        </Link>
      }
      archiveLink={
        <Link
          to="/projects/$ownerId/$projectNumber"
          params={params}
          search={{ archived: search.archived ? undefined : true }}
        >
          {search.archived ? '查看所有項目' : '查看已封存項目'}
        </Link>
      }
      params={params}
      search={search}
      onCreated={(id) => void navigate({ search: { item: id } })}
      onViewSaved={(viewId) =>
        void navigate({
          to: '/projects/$ownerId/$projectNumber/views/$viewId',
          params: { ...params, viewId },
        })
      }
      onFilter={(filter) =>
        void navigate({ search: { ...search, filter: filter || undefined }, replace: true })
      }
    />
  )
}
