import * as m from '@/app/i18n/generated/messages.js'
import type { ReactNode } from 'react'
import { RepositoryOperationScope, type RepositorySelection } from '../repository'

export type RepositoryToolTarget = Pick<RepositorySelection, 'subject' | 'ownerId' | 'repositoryId'>
export type RepositoryToolAccess = { canWrite: boolean; archived: boolean }

/** Tools uses the same current Repository selection as Playground; only its presentation differs. */
export function RepositoryToolScope({
  subject,
  label,
  owners,
  defaultOwner,
  defaultRepository,
  render,
}: {
  subject: string
  label: string
  owners: readonly { id: string; name: string }[]
  defaultOwner: string
  defaultRepository?: string
  render(target: RepositoryToolTarget, initial: boolean, access: RepositoryToolAccess): ReactNode
}) {
  return (
    <section aria-label={m.direct_management_items()} className="grid gap-3">
      <h2>
        {m.direct_management()}
        {label}
      </h2>
      <RepositoryOperationScope
        subject={subject}
        owners={owners}
        defaultOwner={defaultOwner}
        defaultRepository={defaultRepository}
        repositoryLabel={m.business_repository()}
        render={({ subject, ownerId, repositoryId, repository, canWrite }) =>
          render(
            { subject, ownerId, repositoryId },
            ownerId === defaultOwner && repositoryId === defaultRepository,
            { canWrite, archived: repository.archived === true },
          )
        }
      />
    </section>
  )
}
