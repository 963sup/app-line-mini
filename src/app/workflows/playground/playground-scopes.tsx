import * as m from '@/app/i18n/generated/messages.js'
import { useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { AccountDirectoryEntry, TeamSummary } from '../../../contexts/account/contracts/client'
import { useAccountDirectory } from '../../features/account'
import { repositoryKeys } from '../../features/repository'
import { useRepositoryIssues } from '../../features/repository/issue'
import { FollowUpOperations } from '../../features/automation'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import type { RepositorySelection } from '../repository'
import { failureText } from '../../feedback/failure-text'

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
        {m.target_account()}
        <NativeSelect value={selected?.id ?? ''} onChange={(event) => setId(event.target.value)}>
          <NativeSelectOption value="">{m.select_account()}</NativeSelectOption>
          {eligible.map((entry) => (
            <NativeSelectOption key={entry.id} value={entry.id}>
              {entry.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      {directory.isError && <p role="alert">{failureText(directory.error)}</p>}
      {selected && directory.isPending && <p role="status">{m.loading_account()}</p>}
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
  if (!query.data) return <p role="status">{m.loading_source_issue()}</p>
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
