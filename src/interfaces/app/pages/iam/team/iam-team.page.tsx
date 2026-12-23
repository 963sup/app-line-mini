import {
  RepositoryLink,
  renderRosterIdentity,
} from '../../../layouts/mini-app/mini-app-resource-navigation.view'
import { PersonPicker } from '../../../features/account/resources/account-resources.entry'
import { SlugSettings } from '../../../features/account/slug/account-slug.entry'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { LineGroupNotifications } from '../../../features/interaction/interaction-public.entry'
import { Suspense, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import {
  renderTeamLink,
  teamLocation,
} from '../../../layouts/mini-app/mini-app-team-navigation-entry.view'
import { PublicAddress } from '../../../layouts/mini-app/mini-app-public-address-navigation-entry.view'
import { OrganizationRepositoryAccess } from '../../../widgets/organization/organization-public.entry'
import { AccountGovernance, TeamSettings } from '../../../features/account/account-public.entry'
import { Members } from '../../../features/iam/iam-public.entry'
import { ProfileRepositories } from '../../../features/repository/repository-public.entry'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useMiniAppContext } from '../../../layouts/mini-app/mini-app-context.model'

import { teamTabs } from './iam-team-sections.model'

export function TeamPage({
  id,
  teamId,
  kind,
  teamPage,
  setting,
}: {
  id: string
  teamId: string
  kind: 'Organization' | 'Enterprise'
  teamPage: string
  setting?: 'integrations'
}) {
  const [org, setOrg] = useState('')
  const miniApp = useMiniAppContext()
  if (!miniApp) return null

  const { directory } = miniApp
  if (directory?.isError) return <p role="alert">{failureText(directory.error)}</p>
  if (directory?.isPending || directory?.isPlaceholderData)
    return <p role="status">{m.loading_accounts()}</p>
  const data = directory?.data
  if (data?.state !== 'ready' || data.selected.id !== id || data.selected.kind !== kind)
    return <p role="alert">{m.account_unavailable()}</p>

  const teams = data.teams
  const team = teams.find((t) => t.id === id + '/' + teamId && t.ownerAccountId === id)
  if (!team) return <p role="status">{m.team_unavailable()}</p>
  const enterprise = kind === 'Enterprise'
  const subject = miniApp.account.id
  const children = teams.filter((t) => t.parentTeamId === team.id)
  const owners = enterprise
    ? data.accounts.filter((a) => a.kind === 'Organization' && a.enterpriseId === id)
    : [data.selected]
  const owner = owners.find((o) => o.id === org) ?? owners.at(0)
  const labels = {
    members: m.members,
    organizations: m.organizations,
    children: m.child_teams_nav,
    repositories: m.repositories,
    settings: m.settings,
  }
  const search = { workspace: id, team: undefined, section: 'teams' }
  return (
    <article className="grid min-w-0 gap-4">
      <header>
        {enterprise ? (
          <Link to="/enterprises/$enterpriseId" params={{ enterpriseId: id }} search={search}>
            {data.selected.name}
          </Link>
        ) : (
          <Link to="/organizations/$organizationId" params={{ organizationId: id }} search={search}>
            {data.selected.name}
          </Link>
        )}
        <h1 className="wrap-anywhere">{team.name}</h1>
        {team.description && <p className="wrap-anywhere">{team.description}</p>}
      </header>
      <nav
        aria-label={m.team()}
        className="resource-tabs flex gap-4 overflow-x-auto whitespace-nowrap border-b"
      >
        {teamTabs[kind].map((page) => (
          <Link
            key={page}
            {...teamLocation(id, teamId, page)}
            aria-current={teamPage === page ? 'page' : undefined}
          >
            {labels[page]()}
          </Link>
        ))}
      </nav>
      {teamPage === 'organizations' && (
        <AccountGovernance
          subject={subject}
          accountId={id}
          teamId={team.id}
          view="organizations"
          renderOrganization={(organizationId, name) => (
            <Link
              to="/organizations/$organizationId"
              params={{ organizationId }}
              search={{ workspace: organizationId, team: undefined }}
            >
              {name}
            </Link>
          )}
        />
      )}
      {teamPage === 'members' && (
        <Members
          renderIdentity={renderRosterIdentity}
          PersonPicker={PersonPicker}
          subject={subject}
          accountId={id}
          teamId={team.id}
        />
      )}
      {teamPage === 'children' &&
        (children.length ? (
          <ul>
            {children.map((child) => (
              <li key={child.id}>{renderTeamLink(id, child)}</li>
            ))}
          </ul>
        ) : (
          <p>{m.no_visible_child_teams()}</p>
        ))}
      {teamPage === 'settings' && (
        <div className="page-split">
          <nav className="page-subnav" aria-label={m.settings()}>
            <Link
              to="."
              search={{ setting: undefined }}
              aria-current={!setting ? 'page' : undefined}
            >
              {m.general_nav()}
            </Link>
            <Link
              to="."
              search={{ setting: 'integrations' }}
              aria-current={setting ? 'page' : undefined}
            >
              {m.integrations_nav()}
            </Link>
          </nav>
          <div className="grid min-w-0 gap-4">
            {setting === 'integrations' ? (
              <Suspense fallback={null}>
                <LineGroupNotifications
                  resource={{ kind: 'Team', id: team.id }}
                  subject={subject}
                />
              </Suspense>
            ) : (
              <>
                <SlugSettings
                  subject={subject}
                  ownerId={id}
                  id={teamId}
                  collection={enterprise ? 'EnterpriseTeam' : 'Team'}
                  renderLink={(username, slug) =>
                    enterprise ? (
                      <Link
                        to="/enterprises/$username/teams/$slug"
                        params={{ username, slug }}
                        search={{ workspace: undefined, team: undefined }}
                      >
                        /enterprises/{username}/teams/{slug}
                      </Link>
                    ) : (
                      <PublicAddress username={username} collection="Team" slug={slug} />
                    )
                  }
                />
                <TeamSettings teams={teams} key={team.id} subject={subject} team={team} />
              </>
            )}
          </div>
        </div>
      )}
      {teamPage === 'repositories' &&
        (owner ? (
          <section key={owner.id} className="grid min-w-0 gap-3">
            {enterprise && (
              <NativeSelect
                aria-label={m.organization()}
                value={owner.id}
                onChange={(e) => setOrg(e.target.value)}
              >
                {owners.map((o) => (
                  <NativeSelectOption key={o.id} value={o.id}>
                    {o.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
            {owner.isOwner && (
              <OrganizationRepositoryAccess
                subject={subject}
                id={owner.id}
                section="roles"
                teamId={team.id}
              />
            )}
            <ProfileRepositories
              subject={subject}
              ownerId={owner.id}
              teamId={team.id}
              renderLink={(repo) => (
                <RepositoryLink params={{ ownerId: owner.id, repositoryId: repo.id }}>
                  {repo.name}
                </RepositoryLink>
              )}
            />
          </section>
        ) : (
          <p>{m.no_visible_organizations()}</p>
        ))}
    </article>
  )
}
