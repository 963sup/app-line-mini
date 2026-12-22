import { refreshFamilies } from '../../../query/query-refresh.model'
import { useRepository } from '../repository-use-repository.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import {
  isRepositoryRole,
  repositoryRoles,
} from '../../../../../contexts/governance/contracts/iam-client.api'
import type { RepositoryRole } from '../../../../../contexts/governance/contracts/iam-client.api'
import { RepositoryAccessSettings } from './repository-access.view'
import { useState } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { RepositoryPeopleList, repositoryRoleLabels } from './repository-people.view'
import { useQueryClient } from '@tanstack/react-query'
import { permitsDirectRole } from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import type { NamedAccessCommand } from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { repositoryAccessOptions, submitAccess } from './repository-access-operations.model'

export function NamedAccess({
  PersonPicker,
  ownerId,
  repositoryId,
  subject,
  archived,
  renderPerson,
  renderIdentity,
}: {
  renderIdentity: (id: string) => ReactNode
  renderPerson: (uid: string, name: string) => ReactNode
  ownerId: string
  repositoryId: string
  PersonPicker: ComponentType<{
    subject: string
    label: string
    onSelect: (value: string) => void
    disabled: boolean
    value: string
  }>
  subject: string
  archived: boolean
}) {
  const [role, setRole] = useState<RepositoryRole | 'summary'>('summary')
  const [uid, setUid] = useState('')
  const client = useQueryClient()
  const options = repositoryAccessOptions(subject, ownerId, repositoryId)
  const { queryKey } = options
  const { useView, useCommand } = useRepository()
  const access = useView('access', options)
  const change = useCommand('access.grant', {
    mutationFn: (command: Exclude<NamedAccessCommand, { action: 'remove-collaborator' }>) =>
      submitAccess(command),
    onSuccess: () => setUid(''),
    onSettled: () => refreshFamilies(client, [queryKey]),
  })
  const data = access.data
  const roleLabels = repositoryRoleLabels()
  return (
    <section className="grid gap-3" aria-label={m.repository_access_nav()}>
      {access.isPending && <p role="status">{m.loading()}</p>}
      <h3>
        {ownerId.startsWith('organization:') ? m.collaborators_teams_nav() : m.collaborators_nav()}
      </h3>
      {access.isError && <p role="alert">{failureText(access.error)}</p>}
      {data && (
        <>
          <RepositoryPeopleList
            data={data}
            renderPerson={renderPerson}
            renderAction={(memberId) =>
              data.directRoles.some((grant) => grant.uid === memberId) && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={change.isPending}
                  onClick={() =>
                    change.mutate({
                      action: 'set-role',
                      ownerId,
                      repositoryId,
                      uid: memberId,
                      role: null,
                      version: data.version,
                    })
                  }
                >
                  {m.remove_collaborator_grant()}
                </Button>
              )
            }
          />
          {data.directReaders.length > 0 && <h4>{m.summary_view()}</h4>}
          <ul>
            {data.directReaders.map((reader) => (
              <li key={reader}>
                {renderIdentity(reader)}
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
              className="grid max-w-xl gap-3"
              onSubmit={(e) => {
                e.preventDefault()
                if (!uid) return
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
              <PersonPicker
                subject={subject}
                label={m.find_collaborator()}
                onSelect={setUid}
                disabled={change.isPending}
                value={uid}
              />
              <label>
                {m.authorization_scope()}
                <NativeSelect
                  value={role}
                  onChange={(e) =>
                    setRole(isRepositoryRole(e.target.value) ? e.target.value : 'summary')
                  }
                >
                  <NativeSelectOption value="summary">{m.summary_view()}</NativeSelectOption>
                  {repositoryRoles
                    .filter((candidate) =>
                      permitsDirectRole(ownerId.startsWith('organization:'), candidate),
                    )
                    .map((r) => (
                      <NativeSelectOption key={r} value={r}>
                        {roleLabels[r]}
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
              <h4>{m.organization_permissions_nav()}</h4>
              <p>{m.base_permission_value({ permission: data.basePermission })}</p>

              <h4>{m.teams_nav()}</h4>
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
