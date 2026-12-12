import { Button } from '@/shadcn/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import {
  repositoryRoles,
  isRepositoryRole,
  type RepositoryRole,
} from '../../../../contexts/iam/contracts/client'
import { failureText } from '@/app/feedback/failure-text'
import { useState } from 'react'
import { repositoryKeys } from '../query-keys'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

type Settings = {
  version: number
  permission: 'none' | RepositoryRole
  teams: { id: string; name: string }[]
  repositories: {
    id: string
    name: string
    teamIds: string[]
    accessVersion: number
    teamRoles: { id: string; role?: RepositoryRole }[]
  }[]
}
type Change =
  | { action: 'set-base'; permission: Settings['permission'] }
  | {
      action: 'grant' | 'revoke'
      repositoryId: string
      teamId: string
      role?: RepositoryRole
      accessVersion?: number
    }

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
  repositoryId: fixedRepositoryId,
  subject,
  section,
  onAccessChanged,
}: {
  organizationId: string
  repositoryId?: string
  subject: string
  section?: 'roles' | 'base'
  onAccessChanged?: () => Promise<void>
}) {
  const client = useQueryClient()
  const [expanded, setExpanded] = useState(false)
  const open = Boolean(section) || expanded
  const [selectedId, setRepositoryId] = useState('')
  const repositoryId = fixedRepositoryId ?? selectedId
  const [teamRole, setTeamRole] = useState<RepositoryRole>('read')
  const [teamId, setTeamId] = useState('')
  const scope = repositoryKeys.access(subject, organizationId)
  const key = fixedRepositoryId ? [...scope, fixedRepositoryId, 'team-settings'] : scope
  const settings = useQuery<Settings>({
    queryKey: key,
    enabled: open,
    queryFn: () => post(organizationId, { action: 'inspect', repositoryId: fixedRepositoryId }),
  })
  const change = useMutation({
    mutationFn: (operation: Change & { expectedVersion: number }) =>
      post(organizationId, operation),
    onSettled: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: scope }),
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
      {!section && (
        <Button
          size="sm"
          variant="outline"
          type="button"
          aria-expanded={open}
          onClick={() => setExpanded(!open)}
        >
          {fixedRepositoryId ? '管理團隊授權' : 'Repository 存取設定'}
        </Button>
      )}
      {open && settings.isPending && <p role="status">載入存取設定…</p>}
      {open && settings.isError && (
        <p role="alert">
          {failureText(settings.error)}{' '}
          <Button size="sm" variant="outline" type="button" onClick={() => void settings.refetch()}>
            重試
          </Button>
        </p>
      )}
      {open && data && (
        <>
          {!fixedRepositoryId && section !== 'roles' && (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                const permission = new FormData(event.currentTarget).get('permission')
                if (
                  (permission === 'none' || isRepositoryRole(permission)) &&
                  permission !== data.permission
                )
                  change.mutate({ action: 'set-base', permission, expectedVersion: data.version })
              }}
            >
              <label>
                組織基礎權限
                <NativeSelect
                  key={data.permission}
                  name="permission"
                  defaultValue={data.permission}
                  disabled={busy}
                >
                  <NativeSelectOption value="none">None</NativeSelectOption>
                  {repositoryRoles.map((role) => (
                    <NativeSelectOption key={role} value={role}>
                      {role[0].toUpperCase() + role.slice(1)}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </label>
              <Button size="sm" variant="default" type="submit" disabled={busy}>
                儲存基礎權限
              </Button>
            </form>
          )}
          {section !== 'base' && data.repositories.length > 0 && data.teams.length > 0 && (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                if (selected && teamId && !busy)
                  change.mutate({
                    action:
                      assigned &&
                      (selected.teamRoles.find((team) => team.id === teamId)?.role ?? 'read') ===
                        teamRole
                        ? 'revoke'
                        : 'grant',
                    role: teamRole,
                    accessVersion: selected.accessVersion,
                    repositoryId,
                    teamId,
                    expectedVersion: data.version,
                  })
              }}
            >
              {!fixedRepositoryId && (
                <label>
                  Repository
                  <NativeSelect
                    value={repositoryId}
                    disabled={busy}
                    onChange={(event) => setRepositoryId(event.target.value)}
                  >
                    <NativeSelectOption value="">選擇 Repository</NativeSelectOption>
                    {data.repositories.map((repo) => (
                      <NativeSelectOption key={repo.id} value={repo.id}>
                        {repo.name}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </label>
              )}
              <label>
                組織團隊
                <NativeSelect
                  value={teamId}
                  disabled={busy}
                  onChange={(event) => setTeamId(event.target.value)}
                >
                  <NativeSelectOption value="">選擇組織團隊</NativeSelectOption>
                  {data.teams.map((team) => (
                    <NativeSelectOption key={team.id} value={team.id}>
                      {team.name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </label>
              <label>
                團隊角色
                <NativeSelect
                  value={teamRole}
                  onChange={(e) => {
                    if (isRepositoryRole(e.target.value)) setTeamRole(e.target.value)
                  }}
                >
                  {repositoryRoles.map((role) => (
                    <NativeSelectOption key={role} value={role}>
                      {role}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </label>
              <Button
                size="sm"
                variant="default"
                type="submit"
                disabled={!selected || !teamId || busy}
              >
                {assigned &&
                (selected?.teamRoles.find((team) => team.id === teamId)?.role ?? 'read') ===
                  teamRole
                  ? '撤銷團隊 '
                  : '授予團隊 '}
                {teamRole[0].toUpperCase() + teamRole.slice(1)}
              </Button>
            </form>
          )}
          {section === 'roles' && (!data.repositories.length || !data.teams.length) && (
            <p className="text-muted-foreground">
              需要至少一個儲存庫和一個組織團隊，才能設定團隊角色。
            </p>
          )}
          {change.isError && <p role="alert">{failureText(change.error)}</p>}
        </>
      )}
    </section>
  )
}
