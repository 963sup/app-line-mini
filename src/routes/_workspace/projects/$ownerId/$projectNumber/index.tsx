import { createFileRoute, Link } from '@tanstack/react-router'
import { useProjectPage } from './-project-page'
import {
  ItemArchiveButton,
  ViewForm,
  ConvertDraftIssue,
  CreateDraftIssue,
  ProjectItems,
} from '../../../../../contexts/project/ui'
export const Route = createFileRoute('/_workspace/projects/$ownerId/$projectNumber/')({
  validateSearch: (
    search: Record<string, unknown>,
  ): { item?: string; filter?: string; archived?: boolean } => ({
    archived: search.archived === true ? true : undefined,
    item: typeof search.item === 'string' ? search.item : undefined,
    filter: typeof search.filter === 'string' ? search.filter : undefined,
  }),
  component: Items,
})
function Items() {
  const { project, manage, subject } = useProjectPage()
  const params = Route.useParams()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <>
      {manage && (
        <CreateDraftIssue
          key={project.id}
          subject={subject}
          ownerId={params.ownerId}
          projectId={project.id}
          onCreated={(id) => void navigate({ search: { item: id } })}
        />
      )}
      {manage && (
        <details>
          <summary>新增視圖</summary>
          <ViewForm
            scope={{ subject, ownerId: params.ownerId, projectId: project.id }}
            onSaved={(viewId) =>
              void navigate({
                to: '/projects/$ownerId/$projectNumber/views/$viewId',
                params: { ...params, viewId },
              })
            }
          />
        </details>
      )}
      <Link
        to="/projects/$ownerId/$projectNumber"
        params={params}
        search={{ archived: search.archived ? undefined : true }}
      >
        {search.archived ? '查看所有項目' : '查看已封存項目'}
      </Link>
      <ProjectItems
        archived={search.archived === true}
        renderArchive={
          manage
            ? (id, archived) => (
                <ItemArchiveButton
                  key={'archive:' + id}
                  projectId={project.id}
                  ownerId={params.ownerId}
                  subject={subject}
                  itemId={id}
                  archived={archived}
                />
              )
            : undefined
        }
        project={project}
        itemId={search.item}
        filter={search.filter ?? ''}
        onFilter={(filter) =>
          void navigate({ search: { ...search, filter: filter || undefined }, replace: true })
        }
        renderItem={(item) => (
          <Link
            to="/projects/$ownerId/$projectNumber"
            params={params}
            search={{ ...search, item: item.id }}
          >
            {item.title}
          </Link>
        )}
        renderDraftAction={
          manage
            ? (id) => (
                <ConvertDraftIssue
                  key={'convert:' + id}
                  subject={subject}
                  ownerId={params.ownerId}
                  projectId={project.id}
                  itemId={id}
                />
              )
            : undefined
        }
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
      />
    </>
  )
}
