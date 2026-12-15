import { refreshFamilies } from '../sync'
import { useRepository } from '../use-repository'
import * as m from '@/app/i18n/generated/messages.js'
import { Button } from '@/shadcn/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { isRepositoryRole, repositoryRoles } from '../../../../contexts/iam/contracts/client'
import type { RepositoryRole } from '../../../../contexts/iam/contracts/client'
import { failureText } from '@/app/feedback/failure-text'
import { useState } from 'react'
import { repositoryKeys } from '../query-keys'
import { useQueryClient } from '@tanstack/react-query'

type Settings = {
  version: number
  permission: 'none' | RepositoryRole
  teams: Array<{ id: string; name: string }>
  repositories: Array<{
    id: string
    name: string
    teamIds: Array<string>
    accessVersion: number
    teamRoles: Array<{ id: string; role?: RepositoryRole }>
  }>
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
  const settings = useRepository().useView<Settings>('access', {
    queryKey: key,
    enabled: open,
    queryFn: () => post(organizationId, { action: 'inspect', repositoryId: fixedRepositoryId }),
  })
  const change = useRepository().useCommand('access.team', {
    mutationFn: (operation: Change & { expectedVersion: number }) =>
      post(organizationId, operation),
    onSettled: async () => {
      await Promise.all([
        refreshFamilies(client, [scope]),
        refreshFamilies(client, [repositoryKeys.list(subject, organizationId)]),
        refreshFamilies(client, [repositoryKeys.issueScope(subject, organizationId)]),
        onAccessChanged?.(),
      ])
    },
  })
  const busy = settings.isFetching || change.isPending
  const data = settings.data
  const selected = data?.repositories.find((repo) => repo.id === repositoryId)
  const assigned = selected?.teamIds.includes(teamId)
  return (
    <section aria-label={m.repository_access_settings()} className="grid gap-2 px-2 py-1 text-sm">
      {!section && (
        <Button
          size="sm"
          variant="outline"
          type="button"
          aria-expanded={open}
          onClick={() => setExpanded(!open)}
        >
          {fixedRepositoryId ? m.manage_team_grants() : m.repository_access_settings()}
        </Button>
      )}
      {open && settings.isPending && <p role="status">{m.loading_access_settings()}</p>}
      {open && settings.isError && (
        <p role="alert">
          {failureText(settings.error)}{' '}
          <Button size="sm" variant="outline" type="button" onClick={() => void settings.refetch()}>
            {m.retry()}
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
                {m.organization_base_permission()}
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
                {m.save_base_permission()}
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
                  {m.repository()}
                  <NativeSelect
                    value={repositoryId}
                    disabled={busy}
                    onChange={(event) => setRepositoryId(event.target.value)}
                  >
                    <NativeSelectOption value="">{m.select_repo_en()}</NativeSelectOption>
                    {data.repositories.map((repo) => (
                      <NativeSelectOption key={repo.id} value={repo.id}>
                        {repo.name}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </label>
              )}
              <label>
                {m.organization_team()}
                <NativeSelect
                  value={teamId}
                  disabled={busy}
                  onChange={(event) => setTeamId(event.target.value)}
                >
                  <NativeSelectOption value="">{m.select_organization_team()}</NativeSelectOption>
                  {data.teams.map((team) => (
                    <NativeSelectOption key={team.id} value={team.id}>
                      {team.name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </label>
              <label>
                {m.team_role()}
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
                  ? m.revoke_team_prefix()
                  : m.grant_team_prefix()}
                {teamRole[0].toUpperCase() + teamRole.slice(1)}
              </Button>
            </form>
          )}
          {section === 'roles' && (!data.repositories.length || !data.teams.length) && (
            <p className="text-muted-foreground">{m.team_role_requirements()}</p>
          )}
          {change.isError && <p role="alert">{failureText(change.error)}</p>}
        </>
      )}
    </section>
  )
}
