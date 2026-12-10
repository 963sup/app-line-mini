import { ownerAccountLinks } from '../../organizations/-owner-account-links'
import { createFileRoute } from '@tanstack/react-router'
import { accountTabs } from '../../organizations/-owner-account-sections'
import { OwnerAccountPage } from '../../../../app/pages/account/owner-account-page'

export const Route = createFileRoute('/_mini-app/enterprises/$enterpriseId')({
  validateSearch: (raw) => accountTabs(raw, 'Enterprise'),
  component: RoutePage,
})

function RoutePage() {
  const { enterpriseId } = Route.useParams()
  const navigate = Route.useNavigate()
  return (
    <OwnerAccountPage
      {...Route.useSearch()}
      id={enterpriseId}
      kind="Enterprise"
      links={ownerAccountLinks(enterpriseId)}
      selectTab={(section, people) =>
        void navigate({ search: { workspace: enterpriseId, section, people } })
      }
    />
  )
}
