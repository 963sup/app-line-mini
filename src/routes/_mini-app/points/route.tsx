import * as m from '@/app/i18n/generated/messages.js'
import { createFileRoute } from '@tanstack/react-router'
import { PointsPage } from '../../../app/pages/points/points-page'
import { useMiniAppContext } from '../../../app/layouts/workspace/workspace-context'

/** Preserve wallet deep links without treating URL state as authorization. */
export const Route = createFileRoute('/_mini-app/points')({
  validateSearch: (raw): { enterprise?: string; organization?: string; legacy?: string } => ({
    enterprise:
      typeof raw.enterprise === 'string' && /^enterprise:[^/]{1,115}$/.test(raw.enterprise)
        ? raw.enterprise
        : undefined,
    organization:
      typeof raw.organization === 'string' && /^organization:[^/]{1,115}$/.test(raw.organization)
        ? raw.organization
        : undefined,
    legacy:
      typeof raw.legacy === 'string' && /^organization:[^/]{1,115}$/.test(raw.legacy)
        ? raw.legacy
        : undefined,
  }),
  component: PointsRoute,
})

/** Account workspace determines governance mode; historical wallet discovery is source-authorized. */
function PointsRoute() {
  const session = useMiniAppContext()
  const { enterprise, organization, legacy } = Route.useSearch()
  const navigate = Route.useNavigate()
  if (!session) return null
  const directory = session.directory
  if (directory?.isPending || directory?.isPlaceholderData)
    return <p role="status">{m.loading_account()}</p>
  if (directory?.isError || directory?.data?.state !== 'ready')
    return <p role="alert">{m.account_eligibility_unavailable()}</p>
  const accounts = directory.data.accounts
  // Old organization links resolve current affiliation, or open a legacy-only account.
  const old = accounts.find(({ id }) => id === organization)
  return (
    <PointsPage
      subject={session.account.id}
      accounts={accounts}
      selected={session.selected}
      enterprise={enterprise ?? old?.enterpriseId}
      legacy={legacy ?? (organization && !old?.enterpriseId ? organization : undefined)}
      selectWallet={(id) =>
        void navigate({
          search: (previous) => ({
            ...previous,
            organization: undefined,
            enterprise: id.startsWith('enterprise:') ? id : undefined,
            legacy: id.startsWith('organization:') ? id : undefined,
          }),
        })
      }
    />
  )
}
