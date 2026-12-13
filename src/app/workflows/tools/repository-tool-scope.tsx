import * as m from '@/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { Fragment, useState, type ReactNode } from 'react'
import { useRepositoryList } from '../../features/repository'
import { failureText } from '../../feedback/failure-text'

export type RepositoryToolTarget = { subject: string; ownerId: string; repositoryId: string }
export type RepositoryToolAccess = { canWrite: boolean; archived: boolean }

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
  render(target: RepositoryToolTarget, initial: boolean, access: RepositoryToolAccess): ReactNode
}) {
  const [ownerId, setOwnerId] = useState(defaultOwner)
  const [repositoryId, setRepositoryId] = useState(defaultRepository)
  const directory = useRepositoryList(subject, ownerId)
  const target = { subject, ownerId, repositoryId }
  const selected = directory.data?.repositories.find(
    (repo) => repo.id === repositoryId && !repo.summaryOnly,
  )
  return (
    <section aria-label={m.direct_management_items()} className="grid gap-3">
      <h2>
        {m.direct_management()}
        {label}
      </h2>
      <div className="ui-panel grid gap-3 sm:grid-cols-2">
        <label>
          {m.business_account()}{' '}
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
          {m.business_repository()}{' '}
          <NativeSelect
            className="w-full max-w-full"
            value={selected ? repositoryId : ''}
            onChange={(event) => setRepositoryId(event.target.value)}
          >
            <NativeSelectOption value="">{m.select_repository()}</NativeSelectOption>
            {directory.data?.repositories
              .filter((repo) => !repo.summaryOnly)
              .map((repo) => (
                <NativeSelectOption key={repo.id} value={repo.id}>
                  {repo.name}
                </NativeSelectOption>
              ))}
          </NativeSelect>
        </label>
      </div>
      {directory.isError && <p role="alert">{failureText(directory.error)}</p>}
      {repositoryId && directory.isPending && <p role="status">{m.loading_repositories_zh()}</p>}
      {repositoryId && directory.data && !selected && (
        <p role="status">{m.repository_selection_error()}</p>
      )}
      {selected && (
        <Fragment key={JSON.stringify(target)}>
          {render(target, ownerId === defaultOwner && repositoryId === defaultRepository, {
            archived: selected.archived === true,
            canWrite:
              !selected.archived &&
              (directory.data?.canCreate === true ||
                selected.collaborationRole === 'write' ||
                selected.collaborationRole === 'maintain' ||
                selected.collaborationRole === 'admin'),
          })}
        </Fragment>
      )}
    </section>
  )
}
