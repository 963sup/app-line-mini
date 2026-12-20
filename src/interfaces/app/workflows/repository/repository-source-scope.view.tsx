import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { ReactNode } from 'react'
import { RepositoryOperationScope } from './repository-operation-scope.view'
import type { RepositorySelection } from './repository-operation-scope.view'

export type RepositorySourceTarget = Pick<
  RepositorySelection,
  'subject' | 'ownerId' | 'repositoryId'
>
export type RepositorySourceAccess = { canWrite: boolean; archived: boolean }

/** Keep the repository selection scoped to the current account. */
export function RepositorySourceScope({
  subject,
  label,
  owners,
  defaultOwner,
  defaultRepository,
  render,
}: {
  subject: string
  label: string
  owners: ReadonlyArray<{ id: string; name: string }>
  defaultOwner: string
  defaultRepository?: string
  render: (target: RepositorySourceTarget, access: RepositorySourceAccess) => ReactNode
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
        render={({ subject: inputSubject, ownerId, repositoryId, repository, canWrite }) =>
          render(
            { subject: inputSubject, ownerId, repositoryId },
            { canWrite, archived: repository.archived === true },
          )
        }
      />
    </section>
  )
}
