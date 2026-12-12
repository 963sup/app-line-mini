import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { readPopularRepositories } from '../../../../routes/functions/repository/star/read-stars.functions'
import { failureText } from '@/app/feedback/failure-text'
import { Button } from '../../../../shadcn/components/ui/button'

export function PopularRepositories({
  subject,
  ownerId,
  viewAll,
  renderLink,
}: {
  subject: string
  ownerId: string
  viewAll: ReactNode
  renderLink: (repo: { id: string; name: string }) => ReactNode
}) {
  const query = useQuery({
    queryKey: ['repository.read-stars', subject, 'popular', ownerId],
    queryFn: async ({ signal }) => {
      const result = await readPopularRepositories({ data: { ownerId }, signal })
      if (result.status !== 'ok') throw result
      return result.repositories
    },
  })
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
  return (
    <section aria-label="個人 Repositories" className="grid min-w-0 gap-2">
      <header className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">
          {query.data.some((repo) => (repo.count ?? 0) > 0)
            ? 'Popular repositories'
            : 'Repositories'}
        </h2>
        {viewAll}
      </header>
      {query.data.length ? (
        <ul className="divide-y">
          {query.data.map((repo) => (
            <li key={repo.id} className="flex items-baseline justify-between gap-3 py-2">
              <span className="min-w-0 break-words">{renderLink(repo)}</span>
              {repo.count !== null && (
                <span
                  className="shrink-0 text-sm text-muted-foreground"
                  aria-label={repo.count + ' Stars'}
                >
                  ☆ {repo.count}
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>沒有可顯示的 Repositories。</p>
      )}
    </section>
  )
}
