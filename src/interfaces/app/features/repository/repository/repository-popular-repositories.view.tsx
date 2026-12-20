import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'
import { useRepository } from '../repository-use-repository.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { ReactNode } from 'react'
import { readPopularRepositories } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/repository/read-popular-repositories.functions'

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
  const { sources, useView } = useRepository()
  const query = useView('directory', {
    queryKey: sources.starResult(subject, 'popular', ownerId),
    queryFn: async ({ signal }) => {
      const result = await readPopularRepositories({ data: { ownerId }, signal })
      if (result.status !== 'ok') throw result
      return result.repositories
    },
  })
  if (query.isPending) return <p role="status">{m.loading_repositories()}</p>
  if (query.isError)
    return <ReadFailure message={failureText(query.error)} onRetry={() => void query.refetch()} />
  return (
    <section aria-label={m.personal_repositories()} className="grid min-w-0 gap-2">
      <header className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">
          {query.data.some((repo) => (repo.count ?? 0) > 0)
            ? 'Popular repositories'
            : m.repositories()}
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
        <p>{m.no_repositories()}</p>
      )}
    </section>
  )
}
