import { useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { AccountDirectoryEntry, TeamSummary } from '../../../contexts/account/contracts/client'
import { useAccountDirectory } from '../../features/account'
import {
  repositoryKeys,
  useRepositoryList,
  RepositoryCreateForm,
} from '../../features/repository'
import { useRepositoryIssues } from '../../features/repository/issue'
import { FollowUpOperations } from '../../features/automation'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { Button } from '@/shadcn/components/ui/button'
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
export function PlaygroundRepositoryScope({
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

export type AccountSelection = {
  account: AccountDirectoryEntry
  accounts: readonly AccountDirectoryEntry[]
  teams: TeamSummary[]
  refresh: () => Promise<void>
}
export function PlaygroundAccountScope({
  subject,
  accounts,
  kind,
  defaultAccount,
  render,
}: {
  subject: string
  accounts: readonly AccountDirectoryEntry[]
  kind?: 'Organization' | 'Enterprise'
  defaultAccount?: string
  render: (selection: AccountSelection) => ReactNode
}) {
  const eligible = accounts.filter(
    (entry) => entry.kind !== 'User' && (!kind || entry.kind === kind),
  )
  const [id, setId] = useState(
    eligible.some((entry) => entry.id === defaultAccount) ? defaultAccount! : '',
  )
  const selected = eligible.find((entry) => entry.id === id)
  const directory = useAccountDirectory(subject, selected?.id, () => {})
  const data = directory.data
  return (
    <div className="grid min-w-0 gap-3">
      <label>
        目標帳戶
        <NativeSelect value={selected?.id ?? ''} onChange={(event) => setId(event.target.value)}>
          <NativeSelectOption value="">選擇帳戶</NativeSelectOption>
          {eligible.map((entry) => (
            <NativeSelectOption key={entry.id} value={entry.id}>
              {entry.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      {directory.isError && <p role="alert">{failureText(directory.error)}</p>}
      {selected && directory.isPending && <p role="status">載入帳戶…</p>}
      {selected &&
        !directory.isError &&
        !directory.isPlaceholderData &&
        data?.state === 'ready' &&
        data.selected.id === selected.id && (
          <div key={JSON.stringify([subject, selected.id])} className="grid min-w-0 gap-3">
            {render({
              account: data.selected,
              accounts: data.accounts,
              teams: data.teams,
              refresh: async () => {
                await directory.refetch()
              },
            })}
          </div>
        )}
    </div>
  )
}

export function PlaygroundFollowUp({ selection }: { selection: RepositorySelection }) {
  const { subject, ownerId, repositoryId, repositories } = selection
  const query = useRepositoryIssues(subject, ownerId, repositoryId)
  const cache = useQueryClient()
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  if (!query.data) return <p role="status">載入來源 Issue…</p>
  return (
    <FollowUpOperations
      subject={subject}
      ownerId={ownerId}
      sourceRepositoryId={repositoryId}
      repositories={repositories}
      issues={query.data.issues}
      onCreated={async (destination) => {
        await cache.invalidateQueries({
          queryKey: repositoryKeys.issues(subject, ownerId, destination),
        })
      }}
    />
  )
}
