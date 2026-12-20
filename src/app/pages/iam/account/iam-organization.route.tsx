import { loadPublicTitle } from '../../../features/account/public-summary/account-public-summary.entry'
import { isOrganizationSetting } from './iam-organization-settings-sections.model'
import { ownerAccountLinks } from './iam-owner-account-navigation.view'
import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import { accountTabs } from './iam-owner-account-sections.model'
import { OwnerAccountPage } from './iam-owner-account.page'

export const Route = createFileRoute('/_mini-app/organizations/$organizationId/')({
  validateSearch: (raw) => ({
    ...accountTabs(raw, 'Organization'),
    ...(raw.section === 'settings' && isOrganizationSetting(raw.setting)
      ? { setting: raw.setting }
      : {}),
  }),
  beforeLoad: ({ location, search, params }) => {
    if (search.section === 'settings' && !search.setting && location.hash === 'line-group-settings')
      throw redirect({
        to: '/organizations/$organizationId',
        params,
        search: { ...search, setting: 'integrations' },
        hash: '',
        replace: true,
      })
  },
  loader: ({ params, abortController }) =>
    loadPublicTitle('Organization', params.organizationId, abortController.signal),
  component: RoutePage,
})

function RoutePage() {
  const { organizationId } = Route.useParams()
  const navigate = Route.useNavigate()
  return (
    <OwnerAccountPage
      {...Route.useSearch()}
      publicTitle={Route.useLoaderData()}
      key={organizationId}
      openRepository={(repositoryId) =>
        navigate({
          to: '/repositories/$ownerId/$repositoryId',
          params: { ownerId: organizationId, repositoryId },
          search: { workspace: organizationId },
        })
      }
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
