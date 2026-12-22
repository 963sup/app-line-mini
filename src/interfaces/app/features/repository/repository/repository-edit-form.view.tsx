import { accountLookupOperations, addressScope } from '../../../query/query-address-scope.model'
import { useRepository } from '../repository-use-repository.model'
import { refreshFamilies } from '../../../query/query-refresh.model'
import { useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { browseScope } from '../repository-query-keys.model'
import { writeRepository } from './repository-write-repository.model'
import type { RepositoryDirectoryEntry } from './repository-directory-query.model'
import type { RepositoryEdit } from './repository-write-repository.model'

/** Shared read model only. Each command sends the explicit fields of its own edit. */
export type SettingsTarget = Pick<
  RepositoryDirectoryEntry,
  | 'name'
  | 'description'
  | 'visibility'
  | 'address'
  | 'addressCenter'
  | 'addressRadiusMeters'
  | 'additionalSites'
> & {
  subject: string
  ownerId: string
  repositoryId: string
  archived: boolean
  governanceVersion: number
}

/** Keep the draft's original version until cancel or a successful write and refresh. */
export function RepositoryEditForm(props: {
  target: SettingsTarget
  expectedVersion: number
  edit: RepositoryEdit
  disabled: boolean
  saveLabel: string
  onClose: () => void
  children: (pending: boolean) => ReactNode
}) {
  const { target, expectedVersion, edit, onClose } = props
  const { subject, ownerId, repositoryId: id, governanceVersion } = target
  const client = useQueryClient()
  const { sources, useCommand } = useRepository()
  const refresh = () => refreshFamilies(client, [sources.list(subject, ownerId)])
  const change = useCommand('repository.edit', {
    mutationFn: () => writeRepository(ownerId, subject, { ...edit, id, expectedVersion }),
    onError: refresh,
    onSuccess: async () => {
      await refreshFamilies(client, [
        sources.list(subject, ownerId),
        sources.access(subject, ownerId),
        ...(edit.action === 'rename'
          ? [
              browseScope(subject),
              addressScope(subject, ownerId),
              [accountLookupOperations.slug, subject, 'Repository'],
            ]
          : []),
      ])
      onClose()
    },
  })
  const stale = expectedVersion !== governanceVersion
  const blocked = props.disabled || stale || change.isPending
  const error =
    stale && !change.isPending
      ? m.settings_stale()
      : change.isError
        ? failureText(change.error)
        : null
  return (
    <form
      className={edit.action === 'set-address' ? 'grid gap-3' : 'grid gap-2'}
      onSubmit={(event) => {
        event.preventDefault()
        if (!blocked) change.mutate()
      }}
    >
      {props.children(change.isPending)}
      {error && <p role="alert">{error}</p>}
      <div className="flex gap-2">
        <Button size="sm" type="submit" disabled={blocked}>
          {props.saveLabel}
        </Button>
        <Button
          size="sm"
          variant={edit.action === 'set-address' ? 'outline' : 'ghost'}
          type="button"
          disabled={change.isPending}
          onClick={onClose}
        >
          {m.cancel()}
        </Button>
      </div>
    </form>
  )
}
