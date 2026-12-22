import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useRepositoryList } from './repository-directory-query.model'
import type { ReactNode } from 'react'

export function ProfileRepositories({
  subject,
  ownerId = subject,
  renderLink,
  teamId,
  manageLink,
}: {
  manageLink?: ReactNode
  teamId?: string
  ownerId?: string
  subject: string
  renderLink: (repo: { id: string; name: string }) => ReactNode
}) {
  const query = useRepositoryList(subject, ownerId, teamId)
  if (query.isPending) return <p role="status">{m.loading_repositories()}</p>
  if (query.isError)
    return <ReadFailure message={failureText(query.error)} onRetry={() => void query.refetch()} />
  const entries = query.data.repositories
  return (
    <>
      {query.data.canCreate && manageLink}
      {entries.length ? (
        <ul>
          {entries.map((repo) => (
            <li key={repo.id}>{renderLink(repo)}</li>
          ))}
        </ul>
      ) : (
        <p>{m.no_repositories()}</p>
      )}
    </>
  )
}
