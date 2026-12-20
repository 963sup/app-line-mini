import { renderRosterIdentity } from '../../../layouts/mini-app/mini-app-resource-navigation.view'
import { PersonPicker } from '../../../features/account/resources/account-resources.entry'
import { SlugSettings } from '../../../features/account/slug/account-slug.entry'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { LineGroupNotifications } from '../../../features/interaction/interaction-public.entry'
import { Suspense } from 'react'
import type { ReactNode } from 'react'
import { TeamSettings } from '../../../features/account/account-public.entry'
import { Members } from '../../../features/iam/iam-public.entry'
import { ProfileRepositories } from '../../../features/repository/repository-public.entry'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useMiniAppContext } from '../../../layouts/mini-app/mini-app-context.model'

export function TeamPage({
  id,
  teamId,
  teamPage,
  setting,
  links,
}: {
  id: string
  teamId: string
  teamPage: string
  setting?: 'integrations'
  links: {
    slug: (username: string, slug: string) => ReactNode
    parent: (name: string) => ReactNode
    sections: ReactNode
    settings: ReactNode
    team: (team: { id: string; name: string }) => ReactNode
    manage: ReactNode
    repository: (repo: { id: string; name: string }) => ReactNode
  }
}) {
  const miniApp = useMiniAppContext()
  if (!miniApp) return null

  const { directory } = miniApp
  if (directory?.isError) return <p role="alert">{failureText(directory.error)}</p>
  if (directory?.isPending || directory?.isPlaceholderData)
    return <p role="status">{m.loading_accounts()}</p>
  const data = directory?.data
  if (data?.state !== 'ready' || data.selected.id !== id || data.selected.kind !== 'Organization')
    return <p role="alert">{m.account_unavailable()}</p>

  const teams = data.teams
  const team = teams.find((t) => t.id === id + '/' + teamId && t.ownerAccountId === id)
  if (!team) return <p role="status">{m.team_unavailable()}</p>
  const children = teams.filter((t) => t.parentTeamId === team.id)
  return (
    <article>
      {links.parent(data.selected.name)}
      <h1>{team.name}</h1>
      {team.description && <p>{team.description}</p>}
      <nav aria-label={m.team()} className="resource-tabs">
        {links.sections}
      </nav>
      {teamPage === 'members' && (
        <Members
          renderIdentity={renderRosterIdentity}
          PersonPicker={PersonPicker}
          subject={miniApp.account.id}
          accountId={id}
          teamId={team.id}
        />
      )}
      {teamPage === 'children' &&
        (children.length ? (
          <ul>
            {children.map((child) => (
              <li key={child.id}>{links.team(child)}</li>
            ))}
          </ul>
        ) : (
          <p>{m.no_visible_child_teams()}</p>
        ))}
      {teamPage === 'settings' && (
        <div className="page-split">
          {links.settings}
          <div className="grid min-w-0 gap-4">
            {setting === 'integrations' ? (
              <Suspense fallback={null}>
                <LineGroupNotifications
                  key={JSON.stringify([miniApp.account.id, team.id])}
                  resource={{ kind: 'Team', id: team.id }}
                  subject={miniApp.account.id}
                />
              </Suspense>
            ) : (
              <>
                <SlugSettings
                  subject={miniApp.account.id}
                  ownerId={id}
                  id={teamId}
                  collection="Team"
                  renderLink={links.slug}
                />
                <TeamSettings
                  teams={teams}
                  key={team.id}
                  subject={miniApp.account.id}
                  team={team}
                />
              </>
            )}
          </div>
        </div>
      )}
      {teamPage === 'repositories' && (
        <ProfileRepositories
          subject={miniApp.account.id}
          ownerId={id}
          teamId={team.id}
          manageLink={links.manage}
          renderLink={links.repository}
        />
      )}
    </article>
  )
}
