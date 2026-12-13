import { ownerAccountLinks } from '../../organizations/-owner-account-links'
import * as m from '@/app/i18n/generated/messages.js'
import { isTeamId } from '../../../../contexts/account/contracts/client'
import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { accountTabs } from '../../organizations/-owner-account-sections'
import { OwnerAccountPage } from '../../../../app/pages/account/owner-account-page'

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
    if (search.section === 'settings' && !search.setting && location.hash === 'line-group-settings')
      throw redirect({
        to: '/enterprises/$enterpriseId',
        params,
        search: { ...search, setting: 'integrations' },
        hash: '',
        replace: true,
      })
  },
  component: RoutePage,
})

function RoutePage() {
  const { enterpriseId } = Route.useParams()
  const navigate = Route.useNavigate()
  const search = Route.useSearch()
  return (
    <OwnerAccountPage
      {...Route.useSearch()}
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
