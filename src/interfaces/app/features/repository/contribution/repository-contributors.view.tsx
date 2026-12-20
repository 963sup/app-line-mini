import type { ReactNode } from 'react'
import { useRepository } from '../repository-use-repository.model'
import { useVersions } from '../version-control/repository-version-queries.model'
import { contributorRows } from '../views/repository-contributors.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { readContributors } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/contribution/read-contributions.functions'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'

export function RepositoryContributors({
  subject,
  repositoryId,
  ownerId,
  renderPerson,
}: {
  subject: string
  repositoryId: string
  ownerId: string
  renderPerson: (uid: string, name: string) => ReactNode
}) {
  const { sources, useView } = useRepository()
  const versions = useVersions({ subject, ownerId, repositoryId })
  const query = useView('contributors', {
    queryKey: sources.contributors(subject, ownerId, repositoryId),
    queryFn: async ({ signal }) => {
      const result = await readContributors({
        data: { ownerId, repositoryId, includeCommunity: true },
        signal,
      })
      if (result.status !== 'ok') throw result
      return result
    },
  })
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  if (versions.isError) return <p role="alert">{failureText(versions.error)}</p>
  if (!query.data || !versions.data) return <p role="status">{m.loading_contributors()}</p>
  const rows = contributorRows(
    repositoryId,
    query.data.contributors,
    versions.data.commits,
    versions.data.pulls,
  )
  const { community } = query.data
  return (
    <section className="grid gap-3">
      <h3 className="font-semibold">
        {m.contributors()} ({rows.length})
      </h3>
      <p className="text-sm text-muted-foreground">{m.repo_contribution_scope()}</p>
      {rows.length ? (
        <ol className="resource-list">
          {rows.map((row) => (
            <li
              key={row.uid}
              className="resource-list-row flex flex-wrap items-center justify-between gap-2"
            >
              <span className="min-w-0 break-all font-medium">
                {renderPerson(row.uid, row.uid)}
              </span>{' '}
              <span className="text-sm tabular-nums text-muted-foreground">
                · {m.repo_issue_total({ count: row.issues })} · {m.commits_nav()} {row.commits} ·{' '}
                {m.pull_requests_nav()} {row.pulls}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p>{m.no_records()}</p>
      )}
      {community && (
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            { label: m.repo_stargazers(), ids: community.stargazers },
            { label: m.repo_watchers(), ids: community.watchers },
          ].map(({ label, ids }) => (
            <details className="ui-panel min-w-0" key={label}>
              <summary className="cursor-pointer font-medium">
                {label} ({ids.length})
              </summary>
              <p className="my-2 text-xs text-muted-foreground">{m.repo_current_readers()}</p>
              <ul className="grid max-h-64 gap-2 overflow-auto">
                {ids.map((uid) => (
                  <li className="break-all" key={uid}>
                    {renderPerson(uid, uid)}
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      )}
    </section>
  )
}
