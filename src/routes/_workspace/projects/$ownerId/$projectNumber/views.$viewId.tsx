import { ProjectTableView, ViewForm } from '../../../../../contexts/project/ui'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useProjectPage } from './-project-page'
export const Route = createFileRoute('/_workspace/projects/$ownerId/$projectNumber/views/$viewId')({
  component: Page,
})
function Page() {
  const { viewId, ownerId, projectNumber } = Route.useParams()
  const { project, manage, subject } = useProjectPage()
  const navigate = Route.useNavigate()
  const view = project.views?.find((v) => v.id === viewId)
  if (view)
    return (
      <>
        <ProjectTableView
          project={project}
          view={view}
          renderItem={(item) => (
            <Link
              to="/projects/$ownerId/$projectNumber"
              params={{ ownerId, projectNumber }}
              search={{ item: item.id }}
            >
              {item.title}
            </Link>
          )}
        />
        {manage && (
          <details>
            <summary>視圖設定</summary>
            <ViewForm
              key={view.id + ':' + view.version}
              scope={{ subject, ownerId, projectId: project.id }}
              current={view}
              onDeleted={() =>
                void navigate({
                  to: '/projects/$ownerId/$projectNumber',
                  params: { ownerId, projectNumber },
                })
              }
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
