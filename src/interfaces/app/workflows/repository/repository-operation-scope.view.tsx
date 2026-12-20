import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { useRepositoryList } from '../../features/repository/repository-public.entry'
import { failureText } from '../../feedback/feedback-failure-text.model'

type Owner = { id: string; name: string }
export type RepositorySelection = {
  subject: string
  ownerId: string
  repositoryId: string
  repository: NonNullable<ReturnType<typeof useRepositoryList>['data']>['repositories'][number]
  canWrite: boolean
}

/** Scope selection is presentation coordination only; the source operation still authorizes every call. */
export function RepositoryOperationScope({
  subject,
  owners,
  defaultOwner,
  defaultRepository = '',
  repositoryLabel = m.target_repository(),
  render,
}: {
  subject: string
  owners: ReadonlyArray<Owner>
  defaultOwner: string
  /** Optional deep-linked Repository; it is resolved against the current directory. */
  defaultRepository?: string
  repositoryLabel?: string
  render: (selection: RepositorySelection) => ReactNode
}) {
  const [ownerId, setOwnerId] = useState(
    owners.some((entry) => entry.id === defaultOwner) ? defaultOwner : subject,
  )
  const [id, setId] = useState(ownerId === defaultOwner ? defaultRepository : '')
  const directory = useRepositoryList(subject, ownerId)
  const repositories = directory.data?.repositories ?? []
  const repository = repositories.find((entry) => entry.id === id && !entry.summaryOnly)
  const canOwn = !!directory.data?.canCreate
  const role = repository?.collaborationRole
  return (
    <div className="grid min-w-0 gap-3">
      <label>
        {m.business_account()}
        <NativeSelect
          value={ownerId}
          onChange={(event) => {
            setOwnerId(event.target.value)
            setId('')
          }}
        >
          {owners.map((owner) => (
            <NativeSelectOption key={owner.id} value={owner.id}>
              {owner.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      {directory.isError && <p role="alert">{failureText(directory.error)}</p>}
      {directory.isPending && <p role="status">{m.loading_repositories_zh()}</p>}
      <label>
        {repositoryLabel}
        <NativeSelect value={repository?.id ?? ''} onChange={(event) => setId(event.target.value)}>
          <NativeSelectOption value="">{m.select_repository()}</NativeSelectOption>
          {repositories
            .filter((entry) => !entry.summaryOnly)
            .map((entry) => (
              <NativeSelectOption key={entry.id} value={entry.id}>
                {entry.name}
              </NativeSelectOption>
            ))}
        </NativeSelect>
      </label>
      {id && directory.data && !repository && <p role="status">{m.repository_selection_error()}</p>}
      {repository && !directory.isError && owners.some((entry) => entry.id === ownerId) && (
        <div key={JSON.stringify([subject, ownerId, id])} className="grid min-w-0 gap-3">
          {render({
            subject,
            ownerId,
            repositoryId: id,
            repository,
            canWrite:
              !repository.archived &&
              (canOwn || role === 'write' || role === 'maintain' || role === 'admin'),
          })}
        </div>
      )}
    </div>
  )
}
