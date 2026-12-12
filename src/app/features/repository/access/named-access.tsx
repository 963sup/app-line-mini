import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import {
  repositoryRoles,
  isRepositoryRole,
  type RepositoryRole,
} from '../../../../contexts/iam/contracts/client'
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
  const people = useQuery<{ watchers: string[]; stargazers: string[] }>({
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
      <h3>{ownerId.startsWith('organization:') ? 'Collaborators & teams' : 'Collaborators'}</h3>
      {access.isError && <p role="alert">{failureText(access.error)}</p>}
      {data && (
        <>
          <details>
            <summary>有效協作者（{data.effectiveAccess.length}）</summary>
            {data.effectiveAccess.map(({ uid, role, sources }) => (
              <p key={uid}>
                {uid} · {role}（
                {sources
                  .map((source) => (source.teamId ?? source.source) + ' · ' + source.role)
                  .join('、')}
                ）
              </p>
            ))}
          </details>
          <p>外部協作者 · {data.outsideCollaborators.join('、') || '無'}</p>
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
                移除協作授權
              </Button>
            </p>
          ))}
          <details onToggle={(event) => setShowPeople(event.currentTarget.open)}>
            <summary>關注與收藏名單</summary>
            {people.isError ? (
              <p role="alert">{failureText(people.error)}</p>
            ) : people.data ? (
              <>
                <p>Watcher · {people.data.watchers.join('、') || '無'}</p>
                <p>Stargazer · {people.data.stargazers.join('、') || '無'}</p>
              </>
            ) : (
              <p>載入中…</p>
            )}
          </details>
          <h4>Direct access</h4>
          <ul>
            {data.directReaders.map((reader) => (
              <li key={reader}>
                {reader} · 摘要讀取{' '}
                {data.alsoHasAccess.includes(reader) && <small>撤回後仍有其他有效授權。</small>}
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
                  撤回授權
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
                協作者 UID
                <Input required value={uid} onChange={(e) => setUid(e.target.value)} />
              </label>
              <label>
                授權範圍
                <NativeSelect
                  value={role}
                  onChange={(e) =>
                    setRole(isRepositoryRole(e.target.value) ? e.target.value : 'summary')
                  }
                >
                  <NativeSelectOption value="summary">摘要讀取</NativeSelectOption>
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
                {role === 'summary' ? '授予讀取權' : '儲存協作角色'}
              </Button>
            </form>
          )}
          {data.basePermission && (
            <>
              <h4>Organization access</h4>
              <p>基礎權限 · {data.basePermission}</p>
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
