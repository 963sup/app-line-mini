import { refreshFamilies } from '../../../query/refresh'
import { useRepository } from '../use-repository'
import * as m from '@/app/i18n/generated/messages.js'
import { Button } from '@/shadcn/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import {
  isRepositoryRole,
  repositoryRoles,
} from '../../../../contexts/governance/iam/contracts/client'
import type { RepositoryRole } from '../../../../contexts/governance/iam/contracts/client'
import { failureText } from '@/app/feedback/failure-text'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { submitAccess } from './named-access-query'

type Change = Extract<
  Parameters<typeof submitAccess>[0],
  { action: 'set-base' | 'grant' | 'revoke' }
>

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
  const { sources, useView, useCommand } = useRepository()
  const scope = sources.access(subject, organizationId)
  const key = fixedRepositoryId ? [...scope, fixedRepositoryId, 'team-settings'] : scope
  const settings = useView('access', {
    queryKey: key,
    enabled: open,
    queryFn: ({ signal }) =>
      submitAccess({ action: 'inspect', organizationId, repositoryId: fixedRepositoryId }, signal),
  })
  const change = useCommand('access.team', {
    mutationFn: (operation: Change) => submitAccess(operation),
    onSettled: async () => {
      await Promise.all([
        refreshFamilies(client, [
          scope,
          sources.list(subject, organizationId),
          sources.issueScope(subject, organizationId),
        ]),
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
                  change.mutate({
                    action: 'set-base',
                    organizationId,
                    permission,
                    expectedVersion: data.version,
                  })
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
                    organizationId,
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
