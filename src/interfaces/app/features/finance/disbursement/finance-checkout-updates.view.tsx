import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CheckoutReviewStatus } from './finance-review-status.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { failureText } from '../../../feedback/feedback-failure-text.model'
import { run } from '../../../../../contexts/operations/adapters/inbound/functions/resource/financial/disbursement/disbursement.functions'
import { disbursementQueryScope } from '../finance-query-keys.model'

export function CheckoutUpdates({
  subject,
  ids,
  transactionId,
  enterpriseId,
  repositoryId,
  organizationId,
  renderPoints,
  renderSource,
  immediate = false,
}: {
  subject: string
  ids?: Array<string>
  transactionId?: string
  enterpriseId?: string
  repositoryId?: string
  organizationId?: string
  immediate?: boolean
  renderPoints?: (enterprise: string) => ReactNode
  renderSource: (ownerId: string, repositoryId: string, session: string) => ReactNode
}) {
  const query = useQuery({
    queryKey: [...disbursementQueryScope(subject), 'checkouts', ids ?? null, immediate],
    queryFn: ({ signal }) =>
      run({
        signal,
        data: {
          action: 'history',
          expectedSubject: subject,
          ...(ids ? { checkoutIds: ids, includeSuggestion: true } : { recentDecisions: true }),
        },
      }),
    // Delivery may follow checkout. Stop polling once the review exists or the short retry window expires.
    refetchInterval: ({ state }) =>
      immediate &&
      state.dataUpdateCount < 4 &&
      state.data?.status === 'ok' &&
      'records' in state.data &&
      !state.data.records.length
        ? 1500
        : false,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  })
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  if (immediate && query.isFetching) return null
  if (query.isFetching || !query.data) return <p role="status">{m.loading_financial_history()}</p>
  if (query.data.status !== 'ok') return <p role="alert">{failureText(query.data)}</p>
  if (!('records' in query.data)) return null

  const records = ids
    ? [...query.data.records].sort((a, b) => b.submittedAt - a.submittedAt)
    : query.data.records
  const items = records
    .map((row) => {
      if (
        row.kind !== 'checkout' ||
        row.beneficiaryId !== subject ||
        !row.organizationId ||
        !row.repositoryId ||
        (repositoryId && row.repositoryId !== repositoryId) ||
        (organizationId && row.organizationId !== organizationId) ||
        (enterpriseId && row.enterpriseId !== enterpriseId) ||
        (transactionId && row.transactionId !== transactionId && row.reversalId !== transactionId)
      )
        return null
      return (
        <li className="resource-list-row grid gap-1 text-sm" key={row.id}>
          <CheckoutReviewStatus
            suggestedPoints={'suggestedPoints' in row ? row.suggestedPoints : undefined}
            state={row.state}
            amount={row.amount}
            time={ids ? row.submittedAt : (row.decidedAt ?? row.submittedAt)}
          />
          {!repositoryId && <span className="break-all">{row.repositoryId}</span>}
          {!ids && row.transactionId && renderPoints?.(row.enterpriseId)}
          {!immediate && renderSource(row.organizationId, row.repositoryId, row.id)}
        </li>
      )
    })
    .filter(Boolean)
  if (!items.length) return transactionId ? <p>{m.no_checkout()}</p> : null
  return (
    <section className="grid gap-2">
      {!transactionId && !immediate && (
        <h3>{ids ? m.checkout_progress() : m.checkout_updates()}</h3>
      )}
      <ul className="resource-list">{items}</ul>
    </section>
  )
}
