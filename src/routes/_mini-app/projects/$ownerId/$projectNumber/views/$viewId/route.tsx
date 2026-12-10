import { createFileRoute, Link } from '@tanstack/react-router'
import { ProjectViewPage } from '../../../../../../../app/pages/project/project-view-page'

export const Route = createFileRoute('/_mini-app/projects/$ownerId/$projectNumber/views/$viewId')({
  component: RoutePage,
})

function RoutePage() {
  const { ownerId, projectNumber, viewId } = Route.useParams()
  const navigate = Route.useNavigate()
  return (
    <ProjectViewPage
      ownerId={ownerId}
      viewId={viewId}
      renderItem={(item) => (
        <Link
          to="/projects/$ownerId/$projectNumber"
          params={{ ownerId, projectNumber }}
          search={{ item: item.id }}
        >
          {item.title}
        </Link>
      )}
      onDeleted={() =>
        void navigate({
          to: '/projects/$ownerId/$projectNumber',
          params: { ownerId, projectNumber },
        })
      }
    />
  )
}
