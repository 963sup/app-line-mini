import { createFileRoute } from '@tanstack/react-router'
import { PointsPage } from '../../../app/pages/points/points-page'
import { useMiniAppContext } from '../../../app/layouts/workspace/workspace-context'

/** Preserve selected organization in the deep link without trusting it for authorization. */
export const Route = createFileRoute('/_mini-app/points')({
  validateSearch: (raw): { organization?: string } => ({
    organization:
      typeof raw.organization === 'string' && /^organization:[^/]{1,115}$/.test(raw.organization)
        ? raw.organization
        : undefined,
  }),
  component: PointsRoute,
})

/** The workspace directory filters available scopes; server operations independently recheck them. */
function PointsRoute() {
  const session = useMiniAppContext()
  const { organization } = Route.useSearch()
  const navigate = Route.useNavigate()
  if (!session) return null
  const directory = session.directory
  if (directory?.isPending || directory?.isPlaceholderData) return <p role="status">載入組織…</p>
  if (directory?.isError || directory?.data?.state !== 'ready')
    return <p role="alert">無法取得組織資格。</p>
  const organizations = directory.data.accounts.filter((entry) => entry.kind === 'Organization')
  return (
    <PointsPage
      subject={session.account.id}
      organizations={organizations}
      organizationId={
        organization ??
        (session.selected?.kind === 'Organization' ? session.selected.id : undefined)
      }
      selectOrganization={(id) =>
        void navigate({ search: (previous) => ({ ...previous, organization: id }) })
      }
    />
  )
}
