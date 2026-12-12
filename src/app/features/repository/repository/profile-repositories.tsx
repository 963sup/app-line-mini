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
  if (query.isPending) return <p role="status">載入 Repositories…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          重試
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
        <p>沒有可顯示的 Repositories。</p>
      )}
    </>
  )
}
