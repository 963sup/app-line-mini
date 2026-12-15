import * as m from '@/app/i18n/generated/messages.js'
import { OrganizationSettingsPage } from './organization-settings-page'
import type { OrganizationSetting } from './organization-settings-sections'
import { LineGroupNotifications } from '../../features/interaction'
import { AccountGovernance, AccountManagement } from '../../features/account'
import { OrganizationInsights } from '../../widgets/organization'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../shadcn/components/ui/tabs'
import { AccessInvitations, Members } from '../../features/iam'
import { useRefreshOwnerMembers } from '../../workflows/account-selection'
import { ProfileRepositories } from '../../features/repository'
import { Suspense } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { failureText } from '@/app/feedback/failure-text'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context'

export interface OwnerAccountLinks {
  renderUsername: (name: string) => ReactNode
  repositories: ReactNode
  projects: ReactNode
  repository: (repositoryId: string, name: string) => ReactNode
  enterpriseOverview: (section: 'organizations' | 'teams', count: number) => ReactNode
  organization: (id: string, name: string) => ReactNode
  permissions: (group: 'members' | 'owners', current: boolean) => ReactNode
  manageRepository: (ownerId: string, repositoryId: string) => ReactNode
  team: (team: { id: string; name: string }) => ReactNode
}

export function OwnerAccountPage({
  id,
  kind,
  section,
  people,
  links,
  selectTab,
  setting,
  renderSettingLink,
  settingsNavigation,
  teamSettings,
  renderTeamSettingsLink,
  teamSettingsNavigation,
}: {
  id: string
  section?: string
  setting?: OrganizationSetting
  renderSettingLink?: (setting: OrganizationSetting) => ReactElement
  settingsNavigation?: ReactNode
  teamSettings?: string
  renderTeamSettingsLink?: (teamId: string) => ReactNode
  teamSettingsNavigation?: ReactNode
  people?: string
  kind: 'Organization' | 'Enterprise'
  links: OwnerAccountLinks
  selectTab: (section: string, people?: string) => void
}) {
  const miniApp = useMiniAppContext()
  const refreshOwnerMembers = useRefreshOwnerMembers()
  if (!miniApp) return null

  const { directory } = miniApp
  if (directory?.isError) return <p role="alert">{failureText(directory.error)}</p>
  if (directory?.isPending || directory?.isPlaceholderData)
    return <p role="status">{m.loading_accounts()}</p>
  const data = directory?.data
  if (data?.state !== 'ready' || data.selected.id !== id || data.selected.kind !== kind)
    return <p role="alert">{m.account_unavailable()}</p>

  const teams = data.teams
  const teamPanel = (
    <>
      <section aria-label={m.teams_nav()} className="space-y-2 ui-panel-spacious">
        <h2 className="font-medium">{m.teams_nav()}</h2>
        {(kind === 'Enterprise'
          ? [{ id: 'enterprise', label: m.enterprise_teams_nav() }]
          : [
              { id: 'organization', label: m.organization_teams_nav() },
              { id: 'assigned', label: m.assigned_enterprise_teams_nav() },
            ]
        ).map(({ id: group, label }) => {
          const own = group !== 'assigned'
          const entries = teams.filter((team) => (team.ownerAccountId === id) === own)
          return (
            <div key={group}>
              <h3>{label}</h3>
              {entries.length ? (
                <ul>
                  {entries.map((team) => (
                    <li key={team.id}>
                      {kind === 'Enterprise' ? (
                        <details>
                          <summary>{team.name}</summary>
                          <h4>{m.organizations()}</h4>
                          <AccountGovernance
                            accountId={id}
                            subject={miniApp.account.id}
                            teamId={team.id}
                            view="organizations"
                          />
                          {renderTeamSettingsLink?.(team.id)}
                        </details>
                      ) : own ? (
                        links.team(team)
                      ) : (
                        team.name
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{m.no_visible_teams()}</p>
              )}
            </div>
          )
        })}
        <Members subject={miniApp.account.id} accountId={id} teamsOnly />
      </section>
      <AccountManagement
        panel="teams"
        accountId={id}
        subject={miniApp.account.id}
        kind={kind}
        name={data.selected.name}
        teams={teams}
        onAccountChanged={() => refreshOwnerMembers(miniApp.account.id, id)}
      />
    </>
  )
  const organizations = data.accounts.filter(
    (account) => account.kind === 'Organization' && account.enterpriseId === id,
  )
  const generalSettings = (
    <>
      <AccountManagement
        key={id}
        panel="settings"
        renderUsername={links.renderUsername}
        accountId={id}
        subject={miniApp.account.id}
        kind={kind}
        name={data.selected.name}
        teams={teams}
        onAccountChanged={() => refreshOwnerMembers(miniApp.account.id, id)}
      />
    </>
  )
  const integrations = (
    <Suspense fallback={null}>
      <LineGroupNotifications
        key={JSON.stringify([miniApp.account.id, kind, id])}
        id="line-group-settings"
        resource={{ kind, id }}
        subject={miniApp.account.id}
      />
    </Suspense>
  )
  const selectedTeam =
    kind === 'Enterprise' && teamSettings
      ? teams.find((team) => team.id === teamSettings && team.ownerAccountId === id)
      : undefined
  const enterpriseTeamPanel =
    teamSettings && kind === 'Enterprise' ? (
      selectedTeam ? (
        <section className="grid gap-4">
          <h2>{selectedTeam.name}</h2>
          {teamSettingsNavigation}
          {setting === 'integrations' ? (
            <Suspense fallback={null}>
              <LineGroupNotifications
                key={JSON.stringify([miniApp.account.id, selectedTeam.id])}
                resource={{ kind: 'Team', id: selectedTeam.id }}
                subject={miniApp.account.id}
              />
            </Suspense>
          ) : (
            <AccountGovernance
              accountId={id}
              subject={miniApp.account.id}
              teamId={selectedTeam.id}
              view="organizations"
            />
          )}
        </section>
      ) : (
        <p role="status">{m.team_unavailable()}</p>
      )
    ) : (
      teamPanel
    )
  return (
    <div className="grid min-w-0 gap-5">
      <header>
        <p className="text-sm text-muted-foreground">
          {kind === 'Enterprise' ? m.enterprise() : m.organization()}
        </p>
        <h1>{data.selected.name}</h1>
      </header>
      <Tabs
        key={`tabs-${id}`}
        value={section ?? 'overview'}
        onValueChange={(value) => selectTab(String(value))}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b pb-1">
          <TabsList
            variant="line"
            aria-label={m.account_management()}
            className="max-w-full flex-wrap justify-start group-data-horizontal/tabs:h-auto"
          >
            {kind === 'Enterprise' ? (
              <>
                <TabsTrigger value="overview">{m.overview_nav()}</TabsTrigger>
                <TabsTrigger value="organizations">{m.organizations()}</TabsTrigger>
              </>
            ) : (
              <>
                <TabsTrigger value="overview">{m.overview_nav()}</TabsTrigger>
                {links.repositories}
                {links.projects}
                <TabsTrigger value="teams">{m.teams_nav()}</TabsTrigger>
              </>
            )}
            <TabsTrigger value="people">{m.people_nav()}</TabsTrigger>
            {kind === 'Enterprise' && <TabsTrigger value="teams">{m.teams_nav()}</TabsTrigger>}
            {kind === 'Organization' && (
              <TabsTrigger value="insights">{m.insights_nav()}</TabsTrigger>
            )}
            <TabsTrigger value="settings">{m.settings()}</TabsTrigger>
          </TabsList>
        </div>
        {kind === 'Organization' && (
          <TabsContent value="overview">
            <h2>{m.repositories()}</h2>
            <ProfileRepositories
              subject={miniApp.account.id}
              ownerId={id}
              renderLink={(repo) => links.repository(repo.id, repo.name)}
            />
          </TabsContent>
        )}
        {kind === 'Enterprise' && (
          <TabsContent value="overview">
            <nav aria-label={m.enterprise_overview()} className="grid gap-3 sm:grid-cols-2">
              {links.enterpriseOverview('organizations', organizations.length)}
              {links.enterpriseOverview(
                'teams',
                teams.filter((team) => team.ownerAccountId === id).length,
              )}
            </nav>
          </TabsContent>
        )}
        {kind === 'Enterprise' && (
          <TabsContent value="organizations">
            {organizations.length ? (
              <ul>
                {organizations.map((org) => (
                  <li key={org.id}>{links.organization(org.id, org.name)}</li>
                ))}
              </ul>
            ) : (
              <p>{m.no_visible_organizations()}</p>
            )}
            <details>
              <summary>{m.enterprise_governance_roster()}</summary>
              <AccountGovernance
                subject={miniApp.account.id}
                accountId={id}
                view="organizations"
                renderOrganization={(orgId, name) => links.organization(orgId, name)}
              />
            </details>
          </TabsContent>
        )}
        {kind === 'Organization' && (
          <TabsContent value="insights">
            <OrganizationInsights id={id} subject={miniApp.account.id} />
          </TabsContent>
        )}
        <TabsContent value="teams">{enterpriseTeamPanel}</TabsContent>
        <TabsContent value="people">
          {kind === 'Organization' && (
            <nav aria-label={m.permission_groups_nav()} className="resource-tabs">
              {links.permissions('members', people !== 'owners')}
              {links.permissions('owners', people === 'owners')}
            </nav>
          )}
          <Tabs
            value={people ?? 'members'}
            onValueChange={(value) => selectTab('people', String(value))}
          >
            <TabsList
              aria-label={m.people_nav()}
              className="max-w-full flex-wrap justify-start gap-1 group-data-horizontal/tabs:h-auto"
            >
              {(kind === 'Enterprise' || people !== 'owners') && (
                <>
                  <TabsTrigger value="members">{m.members()}</TabsTrigger>
                  <TabsTrigger value="outside">{m.outside_collaborators_nav()}</TabsTrigger>
                  <TabsTrigger value="invitations">{m.invitations_nav()}</TabsTrigger>
                  {kind === 'Organization' && (
                    <>
                      <TabsTrigger value="pending">
                        {m.pending_repository_invitations()}
                      </TabsTrigger>
                      <TabsTrigger value="failed">{m.failed_invitations_nav()}</TabsTrigger>
                    </>
                  )}
                </>
              )}
              {(kind === 'Enterprise' || people === 'owners') && (
                <TabsTrigger value="owners">
                  {kind === 'Enterprise' ? m.administrators_nav() : m.enterprise_owners_nav()}
                </TabsTrigger>
              )}
              {kind === 'Enterprise' && (
                <TabsTrigger value="enterprise-teams">{m.enterprise_teams_nav()}</TabsTrigger>
              )}
            </TabsList>
            {(['outside', 'invitations', 'pending', 'failed'] as const).map((view) => (
              <TabsContent key={view} value={view}>
                <AccessInvitations
                  subject={miniApp.account.id}
                  ownerId={id}
                  view={view}
                  renderRepository={(ownerId, repositoryId) =>
                    links.manageRepository(ownerId, repositoryId)
                  }
                />
              </TabsContent>
            ))}
            <TabsContent value="owners">
              <AccountGovernance accountId={id} subject={miniApp.account.id} view="owners" />
            </TabsContent>
            <TabsContent value="members">
              <Members subject={miniApp.account.id} accountId={id} />
            </TabsContent>
            {kind === 'Enterprise' && (
              <TabsContent value="enterprise-teams">{teamPanel}</TabsContent>
            )}
          </Tabs>
        </TabsContent>
        <TabsContent value="settings">
          {kind === 'Organization' && renderSettingLink ? (
            <OrganizationSettingsPage
              key={id}
              id={id}
              subject={miniApp.account.id}
              setting={setting}
              renderLink={renderSettingLink}
              general={generalSettings}
              integrations={integrations}
            />
          ) : (
            <div className="page-split">
              {settingsNavigation}
              <div className="grid min-w-0 gap-4">
                {setting === 'integrations' ? integrations : generalSettings}
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
