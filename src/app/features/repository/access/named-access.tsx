import * as m from '@/app/i18n/generated/messages.js'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { isRepositoryRole, repositoryRoles } from '../../../../contexts/iam/contracts/client'
import type { RepositoryRole } from '../../../../contexts/iam/contracts/client'
import { RepositoryAccessSettings } from './repository-access'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { NamedAccessCommand } from '../../../../contexts/repository/contracts/client.ts'
import { failureText } from '@/app/feedback/failure-text'
import { repositoryAccessOptions, submitAccess } from './named-access-query'

export function NamedAccess({
  ownerId,
  repositoryId,
  subject,
  archived,
}: {
  ownerId: string
  repositoryId: string
  subject: string
  archived: boolean
}) {
  const [role, setRole] = useState<RepositoryRole | 'summary'>('summary')
  const [uid, setUid] = useState('')
  const client = useQueryClient()
  const options = repositoryAccessOptions(subject, ownerId, repositoryId)
  const { queryKey } = options
  const access = useQuery(options)
  const [showPeople, setShowPeople] = useState(false)
  const people = useQuery<{ watchers: Array<string>; stargazers: Array<string> }>({
    queryKey: [...queryKey, 'people'],
    enabled: showPeople,
    queryFn: () => submitAccess({ action: 'inspect-people', ownerId, repositoryId }),
  })
  const change = useMutation({
    mutationFn: (command: NamedAccessCommand) => submitAccess(command),
    onSuccess: () => setUid(''),
    onSettled: () => client.invalidateQueries({ queryKey }),
  })
  const data = access.data
  return (
    <section aria-label="Manage access">
      <h3>
        {ownerId.startsWith('organization:') ? m.collaborators_teams_nav() : m.collaborators_nav()}
      </h3>
      {access.isError && <p role="alert">{failureText(access.error)}</p>}
      {data && (
        <>
          <details>
            <summary>
              {m.effective_collaborator_count({ count: data.effectiveAccess.length })}
            </summary>
            {data.effectiveAccess.map(({ uid: itemUid, role: itemRole, sources }) => (
              <p key={itemUid}>
                {itemUid} · {itemRole}（
                {sources
                  .map((source) => (source.teamId ?? source.source) + ' · ' + source.role)
                  .join('、')}
                ）
              </p>
            ))}
          </details>
          <p>
            {m.outside_collaborators_list({
              names: data.outsideCollaborators.join('、') || m.none(),
            })}
          </p>
          {data.directRoles.map((grant) => (
            <p key={grant.uid}>
              {grant.uid} · {grant.role}{' '}
              <Button
                size="sm"
                variant="outline"
                disabled={change.isPending}
                onClick={() =>
                  change.mutate({
                    action: 'set-role',
                    ownerId,
                    repositoryId,
                    uid: grant.uid,
                    role: null,
                    version: data.version,
                  })
                }
              >
                {m.remove_collaborator_grant()}
              </Button>
            </p>
          ))}
          <details onToggle={(event) => setShowPeople(event.currentTarget.open)}>
            <summary>{m.watch_star_lists()}</summary>
            {people.isError ? (
              <p role="alert">{failureText(people.error)}</p>
            ) : people.data ? (
              <>
                <p>Watcher · {people.data.watchers.join('、') || m.none()}</p>
                <p>Stargazer · {people.data.stargazers.join('、') || m.none()}</p>
              </>
            ) : (
              <p>{m.loading()}</p>
            )}
          </details>
          <h4>Direct access</h4>
          <ul>
            {data.directReaders.map((reader) => (
              <li key={reader}>
                {reader}
                {m.summary_access_suffix()}{' '}
                {data.alsoHasAccess.includes(reader) && <small>{m.other_grants_remain()}</small>}
                <Button
                  size="sm"
                  variant="outline"
                  disabled={change.isPending}
                  onClick={() =>
                    change.mutate({
                      ownerId,
                      repositoryId,
                      action: 'revoke-direct',
                      version: data.version,
                      uid: reader,
                    })
                  }
                >
                  {m.revoke_summary_access()}
                </Button>
              </li>
            ))}
          </ul>
          {!archived && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                change.mutate({
                  ownerId,
                  repositoryId,
                  ...(role === 'summary'
                    ? { action: 'grant-direct' as const }
                    : { action: 'set-role' as const, role }),
                  version: data.version,
                  uid: uid.trim(),
                })
              }}
            >
              <label>
                {m.access_recipient_uid()}
                <Input required value={uid} onChange={(e) => setUid(e.target.value)} />
              </label>
              <label>
                {m.authorization_scope()}
                <NativeSelect
                  value={role}
                  onChange={(e) =>
                    setRole(isRepositoryRole(e.target.value) ? e.target.value : 'summary')
                  }
                >
                  <NativeSelectOption value="summary">{m.summary_view()}</NativeSelectOption>
                  {(ownerId.startsWith('organization:') ? repositoryRoles : ['write']).map((r) => (
                    <NativeSelectOption key={r} value={r}>
                      {r}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </label>
              <Button
                size="sm"
                variant="default"
                type="submit"
                disabled={change.isPending || !uid.trim()}
              >
                {role === 'summary' ? m.grant_summary_access() : m.save_collaborator_role()}
              </Button>
            </form>
          )}
          {data.basePermission && (
            <>
              <h4>Organization access</h4>
              <p>{m.base_permission_value({ permission: data.basePermission })}</p>
              <p>Owners · {data.owners.join('、')}</p>
              <h4>Team access</h4>
              <RepositoryAccessSettings
                subject={subject}
                organizationId={ownerId}
                repositoryId={repositoryId}
              />
              <ul>
                {data.teams.map((team) => (
                  <li key={team.id}>
                    {team.name} · {team.role}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </section>
  )
}
