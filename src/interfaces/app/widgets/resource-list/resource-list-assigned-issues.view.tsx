import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { ReactNode } from 'react'
import type {
  GlobalResource,
  ResourceView,
} from '../../../../contexts/governance/contracts/iam-client.api'
import { useGlobalResourcePage } from '../../features/account/resources/account-resources.entry'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { Button } from '@/interfaces/shadcn/components/ui/button'

const view = { kind: 'issue', assigned: true, state: 'open' } satisfies ResourceView

/** Personal open assignments across all readable owners, not selected-owner statistics. */
export function AssignedIssues({
  subject,
  renderHit,
}: {
  subject: string
  renderHit: (hit: GlobalResource) => ReactNode
}) {
  const query = useGlobalResourcePage(subject, view)
  if (query.isFetching) return <p role="status">{m.loading_resources()}</p>
  if (query.isError)
    return <ReadFailure message={failureText(query.error)} onRetry={() => void query.refetch()} />
  if (!query.data) return null
  const { items, nextCursor, coverage } = query.data
  return (
    <div className="grid gap-2">
      {coverage === 'unavailable' && (
        <p role="alert">
          {m.partial_sources_unavailable()}{' '}
          <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
            {m.retry()}
          </Button>
        </p>
      )}
      {items.length ? (
        <ul className="resource-list">
          {items.slice(0, 5).map(
            (hit) =>
              hit.kind === 'issue' && (
                <li
                  className="resource-list-row grid min-w-0 gap-1"
                  key={JSON.stringify([hit.ownerId, hit.repositoryId, hit.id])}
                >
                  <span className="font-medium wrap-anywhere [&_a]:hover:underline">
                    {renderHit(hit)}
                  </span>
                  <span className="text-xs text-muted-foreground wrap-anywhere">
                    {hit.repositoryName} #{hit.number}
                  </span>
                </li>
              ),
          )}
        </ul>
      ) : coverage === 'complete' ? (
        <p className="text-sm text-muted-foreground">{m.no_matching_resources()}</p>
      ) : null}
      {(nextCursor || items.length > 5 || coverage === 'continuing') &&
        coverage !== 'unavailable' && (
          <p className="text-xs text-muted-foreground">{m.continue_full_list()}</p>
        )}
    </div>
  )
}

/** First-page count is exact only with complete coverage; otherwise show a lower bound. */
export function AssignedIssueSummary({ subject }: { subject: string }) {
  const query = useGlobalResourcePage(subject, view)
  if (query.isFetching) return <p role="status">{m.loading_resources()}</p>
  if (query.isError || query.data?.coverage === 'unavailable')
    return (
      <p role="alert">
        {query.isError ? failureText(query.error) : m.partial_sources_unavailable()}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {m.retry()}
        </Button>
      </p>
    )
  if (!query.data) return null
  const { items, nextCursor, coverage } = query.data
  return (
    <p className="text-2xl font-semibold tabular-nums">
      {nextCursor || coverage !== 'complete' ? '≥ ' : ''}
      {items.length}
    </p>
  )
}
