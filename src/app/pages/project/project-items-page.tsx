import { useProjectPageContext } from '../../layouts/project/project-context'
import {
  ItemArchiveButton,
  ViewForm,
  ConvertDraftIssue,
  CreateDraftIssue,
  ProjectItems,
} from '../../features/project'

export function ProjectItemsPage({
  params,
  search,
  onCreated,
  onViewSaved,
  onFilter,
  renderItem,
  renderSource,
  closeDetail,
  archiveLink,
}: {
  params: { ownerId: string; projectNumber: string }
  search: { item?: string; filter?: string; archived?: boolean }
  onCreated: (id: string) => void
  onViewSaved: (id: string) => void
  onFilter: (filter: string) => void
} & {
  renderItem: import('react').ComponentProps<typeof ProjectItems>['renderItem']
  renderSource: import('react').ComponentProps<typeof ProjectItems>['renderSource']
  closeDetail: import('react').ComponentProps<typeof ProjectItems>['closeDetail']
  archiveLink: import('react').ReactNode
}) {
  const { project, manage, subject } = useProjectPageContext()
  return (
    <>
      {manage && (
        <CreateDraftIssue
          key={project.id}
          subject={subject}
          ownerId={params.ownerId}
          projectId={project.id}
          onCreated={onCreated}
        />
      )}
      {manage && (
        <details>
          <summary>新增視圖</summary>
          <ViewForm
            scope={{ subject, ownerId: params.ownerId, projectId: project.id }}
            onSaved={onViewSaved}
          />
        </details>
      )}
      {archiveLink}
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
        onFilter={onFilter}
        renderItem={renderItem}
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
        renderSource={renderSource}
        closeDetail={closeDetail}
      />
    </>
  )
}
