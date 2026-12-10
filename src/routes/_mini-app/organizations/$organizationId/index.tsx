import { isOrganizationSetting } from '../../../../app/pages/account/organization-settings-sections'
import { ownerAccountLinks } from '../-owner-account-links'
import { createFileRoute, Link } from '@tanstack/react-router'
import { accountTabs } from '../-owner-account-sections'
import { OwnerAccountPage } from '../../../../app/pages/account/owner-account-page'

export const Route = createFileRoute('/_mini-app/organizations/$organizationId/')({
  validateSearch: (raw) => ({
    ...accountTabs(raw, 'Organization'),
    ...(raw.section === 'settings' && isOrganizationSetting(raw.setting)
      ? { setting: raw.setting }
      : {}),
  }),
  component: RoutePage,
})

function RoutePage() {
  const { organizationId } = Route.useParams()
  const navigate = Route.useNavigate()
  return (
    <OwnerAccountPage
      {...Route.useSearch()}
      id={organizationId}
      kind="Organization"
      links={ownerAccountLinks(organizationId)}
      renderSettingLink={(setting) => (
        <Link
          to="/organizations/$organizationId"
          params={{ organizationId }}
          search={{
            workspace: organizationId,
            section: 'settings',
            setting: setting === 'general' ? undefined : setting,
          }}
          activeOptions={{ exact: true, explicitUndefined: true }}
        />
      )}
      selectTab={(section, people) =>
        void navigate({ search: { workspace: organizationId, section, people } })
      }
    />
  )
}
