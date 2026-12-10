import { ProjectTableView, ViewForm } from '../../features/project'
import { useProjectPageContext } from '../../layouts/project/project-context'

export function ProjectViewPage({
  ownerId,
  viewId,
  renderItem,
  onDeleted,
}: {
  ownerId: string
  viewId: string
  renderItem: import('react').ComponentProps<typeof ProjectTableView>['renderItem']
  onDeleted: () => void
}) {
  const { project, manage, subject } = useProjectPageContext()
  const view = project.views?.find((v) => v.id === viewId)
  if (view)
    return (
      <>
        <ProjectTableView project={project} view={view} renderItem={renderItem} />
        {manage && (
          <details>
            <summary>視圖設定</summary>
            <ViewForm
              key={view.id + ':' + view.version}
              scope={{ subject, ownerId, projectId: project.id }}
              current={view}
              onDeleted={onDeleted}
            />
          </details>
        )}
      </>
    )
  return (
    <section>
      <h2>專案視圖</h2>
      <p>找不到可存取的已儲存視圖。</p>
    </section>
  )
}
