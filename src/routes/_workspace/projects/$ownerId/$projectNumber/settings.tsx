import { createFileRoute } from '@tanstack/react-router'
import { ProjectSettings } from '../../../../../contexts/project/ui'
import { useProjectPage } from './-project-page'
export const Route = createFileRoute('/_workspace/projects/$ownerId/$projectNumber/settings')({
  component: Page,
})
function Page() {
  const { project, manage, subject } = useProjectPage()
  const { ownerId } = Route.useParams()
  const navigate = Route.useNavigate()
  if (!manage) return <p role="status">沒有專案管理權限。</p>
  return (
    <ProjectSettings
      project={project}
      ownerId={ownerId}
      subject={subject}
      onDeleted={() => void navigate({ to: '/' })}
    />
  )
}
