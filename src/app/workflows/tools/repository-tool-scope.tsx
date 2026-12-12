import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { Fragment, useState, type ReactNode } from 'react'
import { useRepositoryList } from '../../features/repository'
import { failureText } from '../../feedback/failure-text'

export type RepositoryToolTarget = { subject: string; ownerId: string; repositoryId: string }

/** Shares resource selection across the source Features composing a tools view. */
export function RepositoryToolScope({
  subject,
  label,
  owners,
  defaultOwner,
  defaultRepository = '',
  render,
}: {
  subject: string
  label: string
  owners: readonly { id: string; name: string }[]
  defaultOwner: string
  defaultRepository?: string
  render(target: RepositoryToolTarget, initial: boolean): ReactNode
}) {
  const [ownerId, setOwnerId] = useState(defaultOwner)
  const [repositoryId, setRepositoryId] = useState(defaultRepository)
  const directory = useRepositoryList(subject, ownerId)
  const target = { subject, ownerId, repositoryId }
  const selected = directory.data?.repositories.some((repo) => repo.id === repositoryId)
  return (
    <section aria-label="直接管理事項" className="grid gap-3">
      <h2>直接管理{label}</h2>
      <div className="ui-panel grid gap-3 sm:grid-cols-2">
        <label>
          業務帳戶{' '}
          <NativeSelect
            className="w-full max-w-full"
            value={ownerId}
            onChange={(event) => {
              setOwnerId(event.target.value)
              setRepositoryId('')
            }}
          >
            {owners.map((owner) => (
              <NativeSelectOption key={owner.id} value={owner.id}>
                {owner.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        <label>
          業務儲存庫{' '}
          <NativeSelect
            className="w-full max-w-full"
            value={selected ? repositoryId : ''}
            onChange={(event) => setRepositoryId(event.target.value)}
          >
            <NativeSelectOption value="">選擇儲存庫</NativeSelectOption>
            {directory.data?.repositories.map((repo) => (
              <NativeSelectOption key={repo.id} value={repo.id}>
                {repo.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
      </div>
      {directory.isError && <p role="alert">{failureText(directory.error)}</p>}
      {repositoryId && directory.isPending && <p role="status">載入儲存庫…</p>}
      {repositoryId && directory.data && !selected && <p role="status">無法選取指定的儲存庫。</p>}
      {selected && (
        <Fragment key={JSON.stringify(target)}>
          {render(target, ownerId === defaultOwner && repositoryId === defaultRepository)}
        </Fragment>
      )}
    </section>
  )
}
