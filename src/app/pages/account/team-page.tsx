import { LineGroupNotifications } from '../../features/interaction'
import type { ReactNode } from 'react'
import { TeamSettings } from '../../features/account'
import { Members } from '../../features/iam'
import { ProfileRepositories } from '../../features/repository'
import { failureText } from '@/app/feedback/failure-text'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'

export function TeamPage({
  id,
  teamId,
  teamPage,
  links,
}: {
  id: string
  teamId: string
  teamPage: string
  links: {
    parent: (name: string) => ReactNode
    sections: ReactNode
    team: (team: { id: string; name: string }) => ReactNode
    manage: ReactNode
    repository: (repo: { id: string; name: string }) => ReactNode
  }
}) {
  const miniApp = useMiniAppContext()
  if (!miniApp) return null

  const { directory } = miniApp
  if (directory?.isError) return <p role="alert">{failureText(directory.error)}</p>
  if (directory?.isPending || directory?.isPlaceholderData) return <p role="status">載入帳戶中…</p>
  const data = directory?.data
  if (data?.state !== 'ready' || data.selected.id !== id || data.selected.kind !== 'Organization')
    return <p role="alert">無法存取此帳戶。</p>

  const teams = data.teams
  const team = teams.find((t) => t.id === id + '/' + teamId && t.ownerAccountId === id)
  if (!team) return <p role="status">找不到可見團隊。</p>
  const children = teams.filter((t) => t.parentTeamId === team.id)
  return (
    <article>
      {links.parent(data.selected.name)}
      <h1>{team.name}</h1>
      <nav aria-label="Team" className="resource-tabs">
        {links.sections}
      </nav>
      {teamPage === 'members' && (
        <Members subject={miniApp.account.id} accountId={id} teamId={team.id} />
      )}
      {teamPage === 'children' &&
        (children.length ? (
          <ul>
            {children.map((child) => (
              <li key={child.id}>{links.team(child)}</li>
            ))}
          </ul>
        ) : (
          <p>尚無可見子團隊。</p>
        ))}
      {teamPage === 'settings' && (
        <>
          <TeamSettings teams={teams} key={team.id} subject={miniApp.account.id} team={team} />
          <LineGroupNotifications
            key={`line-group-${team.id}`}
            resource={{ kind: 'Team', id: team.id }}
            subject={miniApp.account.id}
          />
        </>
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
