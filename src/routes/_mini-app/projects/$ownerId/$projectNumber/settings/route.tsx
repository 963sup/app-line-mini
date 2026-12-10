import { createFileRoute } from '@tanstack/react-router'
import { ProjectSettingsPage } from '../../../../../../app/pages/project/project-settings-page'

export const Route = createFileRoute('/_mini-app/projects/$ownerId/$projectNumber/settings')({
  component: RoutePage,
})

function RoutePage() {
  const { ownerId } = Route.useParams()
  const navigate = Route.useNavigate()
  return <ProjectSettingsPage ownerId={ownerId} onDeleted={() => void navigate({ to: '/' })} />
}
