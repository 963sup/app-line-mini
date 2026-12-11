import { useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { Button } from '@/shadcn/components/ui/button'
import { repositoryKeys, useRepositoryList, RepositoryCreateForm } from '../../features/repository'
import { failureText } from '../../feedback/failure-text'

type Owner = { id: string; name: string }
export type RepositorySelection = {
  subject: string
  ownerId: string
  repositoryId: string
  repository: NonNullable<ReturnType<typeof useRepositoryList>['data']>['repositories'][number]
  repositories: NonNullable<ReturnType<typeof useRepositoryList>['data']>['repositories']
  canOwn: boolean
  canWrite: boolean
  canMaintain: boolean
  canAdmin: boolean
  refresh: () => Promise<void>
  onDeleted: () => Promise<void>
  onTransferred: (owner: string) => Promise<void>
}

/** Scope selection is presentation coordination only; the source operation still authorizes every call. */
export function RepositoryOperationScope({
  subject,
  owners,
  defaultOwner,
  create,
  render,
}: {
  subject: string
  owners: readonly Owner[]
  defaultOwner: string
  create?: boolean
  render: (selection: RepositorySelection) => ReactNode
}) {
  const [ownerId, setOwnerId] = useState(
    owners.some((entry) => entry.id === defaultOwner) ? defaultOwner : subject,
  )
  const [id, setId] = useState('')
  const cache = useQueryClient()
  const directory = useRepositoryList(subject, ownerId)
  const repositories = directory.data?.repositories ?? []
  const repository = repositories.find((entry) => entry.id === id && !entry.summaryOnly)
  const canOwn = !!directory.data?.canCreate
  const role = repository?.collaborationRole
  const refresh = async () => {
    await cache.invalidateQueries({ queryKey: repositoryKeys.list(subject, ownerId) })
    await directory.refetch()
  }
  return (
    <div className="grid min-w-0 gap-3">
      <label>
        業務帳戶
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
      {directory.isPending && <p role="status">載入儲存庫…</p>}
      {create && canOwn && !directory.isError && (
        <RepositoryCreateForm
          key={ownerId}
          subject={subject}
          ownerId={ownerId}
          trigger={<Button />}
          label="建立儲存庫"
          onCreated={async (repositoryId) => {
            setId(repositoryId)
            await refresh()
          }}
        />
      )}
      <label>
        目標儲存庫
        <NativeSelect value={repository?.id ?? ''} onChange={(event) => setId(event.target.value)}>
          <NativeSelectOption value="">選擇儲存庫</NativeSelectOption>
          {repositories
            .filter((entry) => !entry.summaryOnly)
            .map((entry) => (
              <NativeSelectOption key={entry.id} value={entry.id}>
                {entry.name}
              </NativeSelectOption>
            ))}
        </NativeSelect>
      </label>
      {repository && !directory.isError && owners.some((entry) => entry.id === ownerId) && (
        <div key={JSON.stringify([subject, ownerId, id])} className="grid min-w-0 gap-3">
          {render({
            subject,
            ownerId,
            repositoryId: id,
            repository,
            repositories,
            canOwn,
            canWrite:
              !repository.archived &&
              (canOwn || role === 'write' || role === 'maintain' || role === 'admin'),
            canMaintain: canOwn || role === 'maintain' || role === 'admin',
            canAdmin: canOwn || role === 'admin',
            refresh,
            onDeleted: async () => {
              setId('')
              await refresh()
            },
            onTransferred: async (destination) => {
              await refresh()
              await cache.invalidateQueries({ queryKey: repositoryKeys.list(subject, destination) })
              setOwnerId(destination)
              setId(id)
            },
          })}
        </div>
      )}
    </div>
  )
}
