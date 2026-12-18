import { failureText } from '@/app/feedback/failure-text'
import { ReadFailure } from '@/app/feedback/read-failure'
import * as m from '@/app/i18n/generated/messages.js'
import { useRepositoryList } from './repository-directory'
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
