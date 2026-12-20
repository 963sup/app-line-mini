import { RepositoryLink } from '../../layouts/mini-app/mini-app-resource-navigation.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Link, createFileRoute } from '@tanstack/react-router'
import { ProjectItemsPage } from './project-items.page'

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
        <RepositoryLink
          section="issues"
          params={{
            ownerId: item.repositoryOwnerId,
            repositoryId: item.repositoryId,
            number: item.number,
          }}
        >
          {item.repositoryName} #{item.number}
        </RepositoryLink>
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
