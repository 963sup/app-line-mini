import * as m from '@/app/i18n/generated/messages.js'
import { createFileRoute, Link } from '@tanstack/react-router'
import { RepositorySettingsPage } from '../../../../../../app/pages/repository/repository-settings-page'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/settings')({
  validateSearch: (raw) => ({
    ...(raw.panel === 'access' && { panel: 'access' as const }),
    ...(raw.panel === 'address' && { panel: 'address' as const }),
  }),
  component: RoutePage,
})

function RoutePage() {
  const { ownerId, repositoryId } = Route.useParams()
  const { panel } = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <RepositorySettingsPage
      panel={panel}
      navigation={
        <nav aria-label={m.repository_settings_nav()} className="page-subnav">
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
            search={{ panel: 'access' }}
            aria-current={panel === 'access' ? 'page' : undefined}
          >
            {ownerId.startsWith('organization:')
              ? m.collaborators_teams_nav()
              : m.collaborators_nav()}
          </Link>
          <Link
            to="."
            search={{ panel: 'address' }}
            aria-current={panel === 'address' ? 'page' : undefined}
          >
            {m.address_field()}
          </Link>
        </nav>
      }
      onTransfer={async (destination) => {
        await navigate({
          to: '/repositories/$ownerId/$repositoryId/settings',
          params: { ownerId: destination, repositoryId },
          replace: true,
        })
      }}
      onDelete={async () => {
        await navigate({ to: '/', replace: true })
      }}
    />
  )
}
