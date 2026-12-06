import { AccountManagement } from '../../contexts/account/ui'
import { useState } from 'react'
import { Members } from '../../contexts/iam/ui'
import { useQueryClient } from '@tanstack/react-query'
import { exploreScope } from '../../contexts/explore/ui'
import { projectKeys } from '../../contexts/project/ui'
import { RepositoryAccessSettings, useRepositoryList } from '../../contexts/repository/ui'
import { Link } from '@tanstack/react-router'
import { failureText } from '../../integrations/http/failure-text'
import { useWorkspace } from './-workspace-context'

export function WorkspaceAccountPage({ id, kind }: { id: string; kind: 'Organization' | 'Enterprise' }) {
  const workspace = useWorkspace()
  const [openRoster, setOpenRoster] = useState<string>()
  if (!workspace) return null

  const { directory } = workspace
  if (directory?.isError) return <p role="alert">{failureText(directory.error)}</p>
  if (directory?.isPending || directory?.isPlaceholderData) return <p role="status">載入帳戶中…</p>
  const data = directory?.data
  if (data?.state !== 'ready' || data.selected.id !== id || data.selected.kind !== kind)
    return <p role="alert">無法存取此帳戶。</p>

  const teams = data.teams
  return (
    <main className="max-w-4xl space-y-6 py-5">
      <header>
        <p className="text-sm text-muted-foreground">{kind}</p>
        <h1 className="text-2xl font-semibold">{data.selected.name}</h1>
      </header>
      {kind === 'Organization' && (
        <nav aria-label="組織資源" className="flex gap-4">
          <Link to="/repositories/$ownerId" params={{ ownerId: id }} search={{ workspace: id }}>
            Repositories
          </Link>
          <Link to="/projects/$ownerId" params={{ ownerId: id }} search={{ workspace: id }}>
            Projects
          </Link>
        </nav>
      )}
      <details className="rounded-lg border p-4" name="member-roster"
        onToggle={(event) => {
          if (event.currentTarget.open) setOpenRoster(id)
          else setOpenRoster((current) => current === id ? undefined : current)
        }}>
        <summary className="cursor-pointer font-medium">Members</summary>
        {openRoster === id && (
          <div className="mt-3"><Members key={id} subject={workspace.account.id} accountId={id} /></div>
        )}
      </details>
      <section aria-label="Teams" className="space-y-2 rounded-lg border p-4">
        <h2 className="font-medium">Teams</h2>
        {teams.length ? (
          <ul className="space-y-1">
            {teams.map((team) => <li key={team.id}>{team.name}</li>)}
          </ul>
        ) : <p className="text-sm text-muted-foreground">尚無可見團隊。</p>}
      </section>
      <AccountManagement
        key={id}
        accountId={id}
        subject={workspace.account.id}
        kind={kind}
        name={data.selected.name}
        teams={teams}
        repositorySettings={kind === 'Organization'
          ? <OrganizationRepositoryAccess id={id} subject={workspace.account.id} />
          : undefined}
      />
    </main>
  )
}

function OrganizationRepositoryAccess({ id, subject }: { id: string; subject: string }) {
  const client = useQueryClient()
  const { data, isError } = useRepositoryList(subject, id)
  if (isError || data?.canCreate !== true) return null

  return (
    <RepositoryAccessSettings
      organizationId={id}
      subject={subject}
      onAccessChanged={async () => {
        await Promise.all([
          client.invalidateQueries({ queryKey: projectKeys.ownerScope(subject) }),
          client.invalidateQueries({ queryKey: exploreScope(subject) }),
        ])
      }}
    />
  )
}
