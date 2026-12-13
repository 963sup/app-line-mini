import * as m from '@/app/i18n/generated/messages.js'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ProjectSettingsPage } from '../../../../../../app/pages/project/project-settings-page'

export const Route = createFileRoute('/_mini-app/projects/$ownerId/$projectNumber/settings')({
  validateSearch: (raw): { panel?: 'integrations' } => ({
    panel: raw.panel === 'integrations' ? ('integrations' as const) : undefined,
  }),
  component: RoutePage,
})

function RoutePage() {
  const { ownerId } = Route.useParams()
  const navigate = Route.useNavigate()
  const { panel } = Route.useSearch()
  return (
    <ProjectSettingsPage
      ownerId={ownerId}
      panel={panel}
      onDeleted={() => void navigate({ to: '/home' })}
      navigation={
        <nav aria-label={m.settings()} className="page-subnav">
          <Link
            to="."
            search={{ panel: undefined }}
            activeOptions={{ exact: true, explicitUndefined: true }}
            aria-current={!panel ? 'page' : undefined}
          >
            {m.general_nav()}
          </Link>
          <Link
            to="."
            search={{ panel: 'integrations' }}
            aria-current={panel === 'integrations' ? 'page' : undefined}
          >
            {m.integrations_nav()}
          </Link>
        </nav>
      }
    />
  )
}
