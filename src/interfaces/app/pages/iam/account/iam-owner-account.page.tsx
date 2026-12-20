import { PublicAccountSummary } from '../../../features/account/public-summary/account-public-summary.entry'
import {
  AccountGovernance,
  AccountManagement,
  EnterpriseOrganizations,
  TeamVisibility,
} from '../../../features/account/account-public.entry'
import { SlugSettings } from '../../../features/account/slug/account-slug.entry'
import { Link } from '@tanstack/react-router'
import { renderRosterIdentity } from '../../../layouts/mini-app/mini-app-resource-navigation.view'
import { PersonPicker } from '../../../features/account/resources/account-resources.entry'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { OrganizationSettingsPage } from './iam-organization-settings.page'
import type { OrganizationSetting } from './iam-organization-settings-sections.model'
import { LineGroupNotifications } from '../../../features/interaction/interaction-public.entry'
import { OrganizationInsights } from '../../../widgets/organization/organization-public.entry'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../../shadcn/components/ui/tabs'
import {
  AccessInvitations,
  Members,
  useRefreshOwnerMembers,
} from '../../../features/iam/iam-public.entry'
import { Suspense, useState } from 'react'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { OwnerProjects } from '../../../features/project/project-public.entry'
import {
  OrganizationMap,
  ProfileRepositories,
  RepositoryCreateForm,
  RepositoryRows,
  useRepositoryList,
} from '../../../features/repository/repository-public.entry'
import type { ReactElement, ReactNode } from 'react'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useMiniAppContext } from '../../../layouts/mini-app/mini-app-context.model'

export interface OwnerAccountLinks {
  renderUsername: (name: string) => ReactNode
  project: (number: number, title: string) => ReactNode
  projectSettings: (number: number) => ReactNode
  repository: (repositoryId: string, name: string) => ReactNode
  enterpriseOverview: (section: 'organizations' | 'teams', count: number) => ReactNode
  organization: (id: string, name: string) => ReactNode
  manageRepository: (ownerId: string, repositoryId: string) => ReactNode
  team: (team: { id: string; name: string }) => ReactNode
}

export function OwnerAccountPage(
  props: Omit<Parameters<typeof SignedInAccount>[0], 'miniApp' | 'summary'> & {
    publicTitle: string | null
  },
) {
  const miniApp = useMiniAppContext()
  const { publicTitle, ...account } = props
  const summary = (
    <PublicAccountSummary
      title={!account.section || account.section === 'overview' ? publicTitle : null}
    />
  )
  if (!miniApp) return summary
  return <SignedInAccount {...account} miniApp={miniApp} summary={summary} />
}

function SignedInAccount({
  miniApp,
  summary,
  id,
  kind,
  section,
  people,
  links,
  selectTab,
  openRepository,
  setting,
  renderSettingLink,
  settingsNavigation,
  teamSettings,
  renderTeamSettingsLink,
  teamSettingsNavigation,
}: {
  miniApp: NonNullable<ReturnType<typeof useMiniAppContext>>
  summary: ReactElement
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
  openRepository?: (repositoryId: string) => Promise<void>
  selectTab: (section: string, people?: string) => void
}) {
  const [teamTerm, setTeamTerm] = useState('')
  const [orgTerm, setOrgTerm] = useState('')
  const refreshOwnerMembers = useRefreshOwnerMembers()
  const { directory } = miniApp
  if (directory?.isError) return <p role="alert">{failureText(directory.error)}</p>
  if (directory?.isPending || directory?.isPlaceholderData)
    return <p role="status">{m.loading_accounts()}</p>
  const data = directory?.data
  if (data?.state !== 'ready' || data.selected.id !== id || data.selected.kind !== kind)
    return summary

  const teams = data.teams
  const matches = (name: string, term: string) =>
    name.toLowerCase().includes(term.trim().toLowerCase())
  const teamPanel = (
    <>
      <section aria-label={m.teams_nav()} className="space-y-2 ui-panel-spacious">
        <h2 className="font-medium">{m.teams_nav()}</h2>
        {data.listedNames
          .filter((name) => matches(name, teamTerm))
          .map((name, i) => (
            <p key={i}>{name}</p>
          ))}
        {teams.length > 0 && (
          <Input
            type="search"
            aria-label={m.find_team()}
            placeholder={m.find_team()}
            value={teamTerm}
            onChange={(e) => setTeamTerm(e.target.value)}
          />
        )}
        {(kind === 'Enterprise'
          ? [{ id: 'enterprise', label: m.enterprise_teams_nav() }]
          : [
              { id: 'organization', label: m.organization_teams_nav() },
              { id: 'assigned', label: m.assigned_enterprise_teams_nav() },
            ]
        ).map(({ id: group, label }) => {
          const own = group !== 'assigned'
          const entries = teams.filter(
            (team) => (team.ownerAccountId === id) === own && matches(team.name, teamTerm),
          )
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
                        <>
                          {links.team(team)}
                          {team.description && <p>{team.description}</p>}
                        </>
                      ) : (
                        team.name
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{teamTerm.trim() ? m.nothing_matches() : m.no_visible_teams()}</p>
              )}
            </div>
          )
        })}
        <Members
          renderIdentity={renderRosterIdentity}
          PersonPicker={PersonPicker}
          subject={miniApp.account.id}
          accountId={id}
          teamsOnly
        />
      </section>
      <AccountManagement
        panel="teams"
        accountId={id}
        subject={miniApp.account.id}
        kind={kind}
        teamCreationVersion={data.selected.teamCreationVersion}
        membersCanCreateTeams={data.selected.membersCanCreateTeams}
        name={data.selected.name}
        teams={teams}
        onAccountChanged={() => refreshOwnerMembers(miniApp.account.id, id)}
      />
    </>
  )
  const organizations = data.accounts.filter(
    (account) => account.kind === 'Organization' && account.enterpriseId === id,
  )
  const filtered = organizations.filter((org) => matches(org.name, orgTerm))
  const generalSettings = (
    <>
      {kind === 'Enterprise' && (
        <SlugSettings
          subject={miniApp.account.id}
          ownerId={id}
          id={id.slice(11)}
          collection="Enterprise"
          renderLink={(_, slug) => (
            <Link
              to="/enterprises/$enterpriseId"
              params={{ enterpriseId: slug }}
              search={{ workspace: undefined, team: undefined }}
            >
              /enterprises/{slug}
            </Link>
          )}
        />
      )}
      <AccountManagement
        key={id}
        panel="settings"
        renderUsername={links.renderUsername}
        accountId={id}
        subject={miniApp.account.id}
        kind={kind}
        teamCreationVersion={data.selected.teamCreationVersion}
        membersCanCreateTeams={data.selected.membersCanCreateTeams}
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
          {setting !== 'integrations' && !selectedTeam.visible && (
            <TeamVisibility subject={miniApp.account.id} team={selectedTeam} />
          )}
          {setting !== 'integrations' && (
            <SlugSettings
              subject={miniApp.account.id}
              ownerId={id}
              id={selectedTeam.id.slice(id.length + 1)}
              collection="EnterpriseTeam"
              renderLink={(username, slug) => (
                <Link
                  to="/enterprises/$username/teams/$slug"
                  params={{ username, slug }}
                  search={{ workspace: undefined, team: undefined }}
                >
                  /enterprises/{username}/teams/{slug}
                </Link>
              )}
            />
          )}
          {setting !== 'integrations' && (
            <Members
              renderIdentity={renderRosterIdentity}
              key={selectedTeam.id}
              PersonPicker={PersonPicker}
              subject={miniApp.account.id}
              accountId={id}
              teamId={selectedTeam.id}
            />
          )}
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
                <TabsTrigger value="repositories">{m.repositories()}</TabsTrigger>
                <TabsTrigger value="projects">{m.projects_nav()}</TabsTrigger>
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
        {kind === 'Organization' && openRepository && (
          <>
            <TabsContent value="repositories">
              <OrganizationRepositories
                id={id}
                subject={miniApp.account.id}
                links={links}
                openRepository={openRepository}
              />
            </TabsContent>
            <TabsContent value="projects">
              <OwnerProjects
                heading="h2"
                subject={miniApp.account.id}
                ownerId={id}
                renderProject={links.project}
                renderSettings={links.projectSettings}
              />
            </TabsContent>
          </>
        )}
        {kind === 'Organization' && (
          <TabsContent value="overview">
            <nav aria-label={m.account_management()} className="flex gap-3">
              <Button variant="outline" onClick={() => selectTab('teams')}>
                {m.teams_nav()} · {teams.length}
              </Button>
              <Button variant="outline" onClick={() => selectTab('people')}>
                {m.people_nav()}
              </Button>
              <Button variant="outline" onClick={() => selectTab('projects')}>
                {m.projects_nav()}
              </Button>
            </nav>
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
            <EnterpriseOrganizations
              key={id}
              subject={miniApp.account.id}
              accountId={id}
              refresh={() => refreshOwnerMembers(miniApp.account.id, id)}
            />
            {organizations.length > 0 && (
              <Input
                type="search"
                aria-label={m.find_org()}
                placeholder={m.find_org()}
                value={orgTerm}
                onChange={(e) => setOrgTerm(e.target.value)}
              />
            )}
            {filtered.length ? (
              <ul>
                {filtered.map((org) => (
                  <li key={org.id}>{links.organization(org.id, org.name)}</li>
                ))}
              </ul>
            ) : (
              <p>{orgTerm.trim() ? m.nothing_matches() : m.no_visible_organizations()}</p>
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
          <Tabs
            value={
              kind === 'Organization' && !data.selected.enterpriseId && people === 'owners'
                ? 'organization-owners'
                : (people ?? 'members')
            }
            onValueChange={(value) => selectTab('people', String(value))}
          >
            <TabsList
              aria-label={m.people_nav()}
              className="max-w-full flex-wrap justify-start gap-1 group-data-horizontal/tabs:h-auto"
            >
              <TabsTrigger value="members">{m.members()}</TabsTrigger>
              {kind === 'Organization' && (
                <TabsTrigger value="organization-owners">{m.organization_owners_nav()}</TabsTrigger>
              )}
              {(kind === 'Enterprise' || data.selected.enterpriseId) && (
                <TabsTrigger value="owners">
                  {kind === 'Enterprise' ? m.administrators_nav() : m.enterprise_owners_nav()}
                </TabsTrigger>
              )}
              <TabsTrigger value="outside">{m.outside_collaborators_nav()}</TabsTrigger>
              <TabsTrigger value="invitations">{m.invitations_nav()}</TabsTrigger>
              {kind === 'Organization' && (
                <>
                  <TabsTrigger value="pending">{m.pending_repository_invitations()}</TabsTrigger>
                  <TabsTrigger value="failed">{m.failed_invitations_nav()}</TabsTrigger>
                </>
              )}
            </TabsList>
            {(['outside', 'invitations', 'pending', 'failed'] as const).map((view) => (
              <TabsContent key={view} value={view}>
                <AccessInvitations
                  renderIdentity={renderRosterIdentity}
                  PersonPicker={PersonPicker}
                  subject={miniApp.account.id}
                  ownerId={id}
                  view={view}
                  renderRepository={(ownerId, repositoryId) =>
                    links.manageRepository(ownerId, repositoryId)
                  }
                />
              </TabsContent>
            ))}
            {kind === 'Organization' && (
              <TabsContent value="organization-owners">
                <AccountGovernance
                  renderIdentity={renderRosterIdentity}
                  accountId={id}
                  subject={miniApp.account.id}
                  view="organization-owners"
                />
              </TabsContent>
            )}
            <TabsContent value="owners">
              <AccountGovernance
                accountId={id}
                subject={miniApp.account.id}
                renderIdentity={renderRosterIdentity}
                view="owners"
              />
            </TabsContent>
            <TabsContent value="members">
              <Members
                renderIdentity={renderRosterIdentity}
                PersonPicker={PersonPicker}
                subject={miniApp.account.id}
                accountId={id}
              />
            </TabsContent>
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

function OrganizationRepositories({
  id,
  subject,
  links,
  openRepository,
}: {
  id: string
  subject: string
  links: OwnerAccountLinks
  openRepository: (repositoryId: string) => Promise<void>
}) {
  const [filter, setFilter] = useState('')
  const list = useRepositoryList(subject, id)
  return (
    <section className="grid gap-4">
      <header className="flex items-center justify-between">
        <h2>{m.repositories()}</h2>
        {list.data?.canCreate && (
          <RepositoryCreateForm
            ownerId={id}
            subject={subject}
            label={m.create_repository()}
            trigger={<Button size="sm" variant="outline" />}
            onCreated={openRepository}
          />
        )}
      </header>
      <Suspense fallback={<p>{m.loading()}</p>}>
        <OrganizationMap key={JSON.stringify([subject, id])} subject={subject} ownerId={id} />
      </Suspense>
      <Input
        type="search"
        aria-label={m.repo_name_label()}
        placeholder={m.repo_name_label()}
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
      />
      <RepositoryRows
        filter={filter}
        subject={subject}
        ownerId={id}
        renderLink={(repo) => links.repository(repo.id, repo.name)}
      />
    </section>
  )
}
