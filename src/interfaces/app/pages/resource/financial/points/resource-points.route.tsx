import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { createFileRoute } from '@tanstack/react-router'
import { PointsPage } from './resource-points.page'
import { useMiniAppContext } from '../../../../layouts/mini-app/mini-app-context.model'

/** Preserve wallet deep links without treating URL state as authorization. */
export const Route = createFileRoute('/_mini-app/points')({
  validateSearch: (raw): { enterprise?: string; organization?: string } => ({
    enterprise:
      typeof raw.enterprise === 'string' && /^enterprise:[^/]{1,115}$/.test(raw.enterprise)
        ? raw.enterprise
        : undefined,
    organization:
      typeof raw.organization === 'string' && /^organization:[^/]{1,115}$/.test(raw.organization)
        ? raw.organization
        : undefined,
  }),
  component: PointsRoute,
})

/** Account workspace determines governance mode; historical wallet discovery is source-authorized. */
function PointsRoute() {
  const session = useMiniAppContext()
  const { enterprise, organization } = Route.useSearch()
  const navigate = Route.useNavigate()
  if (!session) return null
  const directory = session.directory
  if (directory?.isPending || directory?.isPlaceholderData)
    return <p role="status">{m.loading_account()}</p>
  if (directory?.isError || directory?.data?.state !== 'ready')
    return <p role="alert">{m.account_eligibility_unavailable()}</p>
  const accounts = directory.data.accounts
  const affiliation = accounts.find(({ id }) => id === organization)
  return (
    <PointsPage
      subject={session.account.id}
      accounts={accounts}
      selected={session.selected}
      enterprise={enterprise ?? affiliation?.enterpriseId}
      selectWallet={(id) =>
        void navigate({
          search: (previous) => ({
            ...previous,
            organization: undefined,
            enterprise: id.startsWith('enterprise:') ? id : undefined,
          }),
        })
      }
    />
  )
}
