import * as navMsg from '@/interfaces/app/i18n/generated/messages.js'
import { Link, createFileRoute } from '@tanstack/react-router'
import { OwnerProjectsPage } from './project-owner-projects.page'

export const Route = createFileRoute('/_mini-app/projects/$ownerId/')({
  validateSearch: (raw): { create?: true } => ({ create: raw.create === true ? true : undefined }),
  component: RoutePage,
})

function RoutePage() {
  const { ownerId } = Route.useParams()
  const { create } = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <OwnerProjectsPage
      ownerId={ownerId}
      create={create}
      dismissCreate={() => {
        if (create)
          void navigate({
            search: (previous) => ({ ...previous, create: undefined }),
            replace: true,
          })
      }}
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
          {navMsg.settings()}
        </Link>
      )}
    />
  )
}
