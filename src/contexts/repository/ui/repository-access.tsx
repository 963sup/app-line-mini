import { failureText } from '../../../integrations/http/failure-text'
import { useState } from 'react'
import { repositoryKeys } from './query-keys'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

type Settings = {
  version: number
  permission: 'none' | 'read'
  teams: { id: string; name: string }[]
  repositories: { id: string; name: string; teamIds: string[] }[]
}
type Change =
  | { action: 'set-base'; permission: Settings['permission'] }
  | { action: 'grant' | 'revoke'; repositoryId: string; teamId: string }

async function post(organizationId: string, body: object) {
  const response = await fetch('/api/repository/manage-access', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ organizationId, ...body }),
  })
  if (!response.ok) throw response
  return response.json()
}

export function RepositoryAccessSettings({
  organizationId,
  subject,
  onAccessChanged,
}: {
  organizationId: string
  subject: string
  onAccessChanged?: () => Promise<void>
}) {
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const [repositoryId, setRepositoryId] = useState('')
  const [teamId, setTeamId] = useState('')
  const key = repositoryKeys.access(subject, organizationId)
  const settings = useQuery<Settings>({
    queryKey: key,
    enabled: open,
    queryFn: () => post(organizationId, { action: 'inspect' }),
  })
  const change = useMutation({
    mutationFn: (operation: Change & { expectedVersion: number }) =>
      post(organizationId, operation),
    onSettled: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: key }),
        client.invalidateQueries({ queryKey: repositoryKeys.list(subject, organizationId) }),
        client.invalidateQueries({ queryKey: repositoryKeys.issueScope(subject, organizationId) }),
        onAccessChanged?.(),
      ])
    },
  })
  const busy = settings.isFetching || change.isPending
  const data = settings.data
  const selected = data?.repositories.find((repo) => repo.id === repositoryId)
  const assigned = selected?.teamIds.includes(teamId)
  return (
    <section aria-label="Repository 存取設定" className="grid gap-2 px-2 py-1 text-sm">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        Repository 存取設定
      </button>
      {open && settings.isPending && <p role="status">載入存取設定…</p>}
      {open && settings.isError && (
        <p role="alert">
          {failureText(settings.error)}{' '}
          <button type="button" onClick={() => void settings.refetch()}>
            重試
          </button>
        </p>
      )}
      {open && data && (
        <>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              const permission = new FormData(event.currentTarget).get('permission')
              if (
                (permission === 'none' || permission === 'read') &&
                permission !== data.permission
              )
                change.mutate({ action: 'set-base', permission, expectedVersion: data.version })
            }}
          >
            <label>
              組織基礎權限
              <select
                key={data.permission}
                name="permission"
                defaultValue={data.permission}
                disabled={busy}
              >
                <option value="none">None</option>
                <option value="read">Read</option>
              </select>
            </label>
            <button type="submit" disabled={busy}>
              儲存基礎權限
            </button>
          </form>
          {data.repositories.length > 0 && data.teams.length > 0 && (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                if (selected && teamId && !busy)
                  change.mutate({
                    action: assigned ? 'revoke' : 'grant',
                    repositoryId,
                    teamId,
                    expectedVersion: data.version,
                  })
              }}
            >
              <label>
                Repository
                <select
                  value={repositoryId}
                  disabled={busy}
                  onChange={(event) => setRepositoryId(event.target.value)}
                >
                  <option value="">選擇 Repository</option>
                  {data.repositories.map((repo) => (
                    <option key={repo.id} value={repo.id}>
                      {repo.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                組織團隊
                <select
                  value={teamId}
                  disabled={busy}
                  onChange={(event) => setTeamId(event.target.value)}
                >
                  <option value="">選擇組織團隊</option>
                  {data.teams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" disabled={!selected || !teamId || busy}>
                {assigned ? '撤銷團隊 Read' : '授予團隊 Read'}
              </button>
            </form>
          )}
          {change.isError && <p role="alert">{failureText(change.error)}</p>}
        </>
      )}
    </section>
  )
}
