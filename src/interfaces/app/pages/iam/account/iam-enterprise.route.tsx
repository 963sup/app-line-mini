import { SlugAddress } from './iam-slug-navigation.view'
import { useMiniAppContext } from '../../../layouts/mini-app/mini-app-context.model'
import { Link, Navigate, createFileRoute, redirect } from '@tanstack/react-router'
import {
  isEnterpriseId,
  isTeamId,
} from '../../../../../contexts/governance/contracts/organization-client.api'
import { parseSlug } from '../../../../../contexts/governance/contracts/iam-client.api'

import {
  PublicAccountSummary,
  loadNamedTitle,
  loadPublicTitle,
} from '../../../features/account/public-summary/account-public-summary.entry'
import { ownerAccountLinks } from './iam-owner-account-navigation.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { accountTabs } from './iam-owner-account-sections.model'
import { OwnerAccountPage } from './iam-owner-account.page'

export const Route = createFileRoute('/_mini-app/enterprises/$enterpriseId')({
  validateSearch: (raw) => ({
    ...accountTabs(raw, 'Enterprise'),
    ...(raw.section === 'teams' && isTeamId(raw.teamSettings)
      ? { teamSettings: raw.teamSettings }
      : {}),
    ...((raw.section === 'settings' || (raw.section === 'teams' && isTeamId(raw.teamSettings))) &&
    raw.setting === 'integrations'
      ? { setting: 'integrations' as const }
      : {}),
  }),
  beforeLoad: ({ location, search, params }) => {
    if (search.section === 'people' && search.people === 'enterprise-teams')
      throw redirect({
        to: '/enterprises/$enterpriseId',
        params,
        search: { workspace: params.enterpriseId, section: 'teams' },
        replace: true,
      })
    if (search.section === 'settings' && !search.setting && location.hash === 'line-group-settings')
      throw redirect({
        to: '/enterprises/$enterpriseId',
        params,
        search: { ...search, setting: 'integrations' },
        hash: '',
        replace: true,
      })
  },
  loader: ({ params, abortController }) =>
    isEnterpriseId(params.enterpriseId)
      ? loadPublicTitle('Enterprise', params.enterpriseId, abortController.signal)
      : loadNamedTitle({ enterprise: params.enterpriseId }, abortController.signal),
  component: RoutePage,
})

function RoutePage() {
  const { enterpriseId } = Route.useParams()
  const navigate = Route.useNavigate()
  const search = Route.useSearch()
  const title = Route.useLoaderData()
  const session = useMiniAppContext()
  if (!isEnterpriseId(enterpriseId)) {
    if (!session || !parseSlug(enterpriseId)) return <PublicAccountSummary title={title} />
    return (
      <SlugAddress
        username="enterprises"
        slug={enterpriseId}
        collection="Enterprise"
        publicTitle={title}
        render={({ id }) => (
          <Navigate
            replace
            to="/enterprises/$enterpriseId"
            params={{ enterpriseId: 'enterprise:' + id }}
            search={{ workspace: 'enterprise:' + id, section: search.section }}
          />
        )}
      />
    )
  }
  return (
    <OwnerAccountPage
      {...Route.useSearch()}
      publicTitle={title}
      key={enterpriseId}
      id={enterpriseId}
      kind="Enterprise"
      links={ownerAccountLinks(enterpriseId)}
      settingsNavigation={
        <nav aria-label={m.settings()} className="page-subnav">
          <Link
            to="."
            search={{ workspace: enterpriseId, section: 'settings' }}
            activeOptions={{ exact: true, explicitUndefined: true }}
            aria-current={!search.setting ? 'page' : undefined}
          >
            {m.general_nav()}
          </Link>
          <Link
            to="."
            search={{ workspace: enterpriseId, section: 'settings', setting: 'integrations' }}
            aria-current={search.setting === 'integrations' ? 'page' : undefined}
          >
            {m.integrations_nav()}
          </Link>
        </nav>
      }
      renderTeamSettingsLink={(teamId) => (
        <Link to="." search={{ workspace: enterpriseId, section: 'teams', teamSettings: teamId }}>
          {m.settings()}
        </Link>
      )}
      teamSettingsNavigation={
        <nav aria-label={m.settings()} className="page-subnav">
          <Link to="." search={{ workspace: enterpriseId, section: 'teams' }}>
            {m.teams_nav()}
          </Link>
          <Link
            to="."
            search={{
              workspace: enterpriseId,
              section: 'teams',
              teamSettings: search.teamSettings,
            }}
            activeOptions={{ exact: true, explicitUndefined: true }}
            aria-current={!search.setting ? 'page' : undefined}
          >
            {m.general_nav()}
          </Link>
          <Link
            to="."
            search={{
              workspace: enterpriseId,
              section: 'teams',
              teamSettings: search.teamSettings,
              setting: 'integrations',
            }}
            aria-current={search.setting === 'integrations' ? 'page' : undefined}
          >
            {m.integrations_nav()}
          </Link>
        </nav>
      }
      selectTab={(section, people) =>
        void navigate({ search: { workspace: enterpriseId, section, people } })
      }
    />
  )
}
