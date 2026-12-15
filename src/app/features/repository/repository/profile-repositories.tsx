import * as m from '@/app/i18n/generated/messages.js'
import { failureText } from '@/app/feedback/failure-text'
import { useRepositoryList } from './repository-directory'
import type { ReactNode } from 'react'
import { Button } from '../../../../shadcn/components/ui/button'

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
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {m.retry()}
        </Button>
      </p>
    )
  const entries = query.data?.repositories
  return (
    <>
      {query.data?.canCreate && manageLink}
      {entries?.length ? (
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
