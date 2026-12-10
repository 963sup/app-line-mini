import { createFileRoute, Link } from '@tanstack/react-router'
import { OwnerProjectsPage } from '../../../../app/pages/project/owner-projects-page'

export const Route = createFileRoute('/_mini-app/projects/$ownerId/')({
  component: RoutePage,
})

function RoutePage() {
  const { ownerId } = Route.useParams()
  return (
    <OwnerProjectsPage
      ownerId={ownerId}
      renderProject={(number, title) => (
        <Link
          className="break-words font-semibold hover:underline"
          to="/projects/$ownerId/$projectNumber"
          params={{ ownerId, projectNumber: String(number) }}
        >
          {title}
        </Link>
      )}
      renderSettings={(number) => (
        <Link
          to="/projects/$ownerId/$projectNumber/settings"
          params={{ ownerId, projectNumber: String(number) }}
        >
          Settings
        </Link>
      )}
    />
  )
}
