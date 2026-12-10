import { useQuery } from '@tanstack/react-query'
import { readContributors } from '../../../../routes/functions/repository/contribution/read-contributions.functions'
import { failureText } from '@/app/feedback/failure-text'

export function RepositoryContributors({
  subject,
  repositoryId,
  ownerId,
}: {
  subject: string
  repositoryId: string
  ownerId: string
}) {
  const query = useQuery({
    queryKey: ['repository.contributors', subject, ownerId, repositoryId],
    queryFn: async ({ signal }) => {
      const result = await readContributors({ data: { ownerId, repositoryId }, signal })
      if (result.status !== 'ok') throw result
      return result.contributors
    },
  })
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  if (query.isPending) return <p role="status">載入貢獻者…</p>
  if (!query.data.length) return <p>尚無 Issue 貢獻。</p>
  return (
    <ul>
      {query.data.map(({ uid, count }) => (
        <li key={uid}>
          {uid} · {count} 個 Issue
        </li>
      ))}
    </ul>
  )
}
