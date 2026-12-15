import * as m from '@/app/i18n/generated/messages.js'
import { Textarea } from '@/shadcn/components/ui/textarea'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { failureText } from '../../../feedback/failure-text'
import { operateExpenseClaim } from './operation'

/** Summarizes only explicitly selected, source-authorized approved claims, not a general ledger. */
export function ExpenseSummary({
  scope,
}: {
  scope: { subject: string; ownerId: string; repositoryId: string }
}) {
  const [input, setInput] = useState('')
  const [ids, setIds] = useState<Array<string>>([])
  const selected = [...new Set(input.trim().split(/\s+/).filter(Boolean))]
  const query = useQuery({
    queryKey: ['finance.expenseClaim.summary', scope, ids],
    enabled: ids.length > 0,
    queryFn: ({ signal }) =>
      operateExpenseClaim(
        {
          action: 'summarize',
          references: ids.map((id) => ({
            ownerId: scope.ownerId,
            repositoryId: scope.repositoryId,
            id,
          })),
        },
        signal,
      ),
  })
  const totals =
    !query.isError && query.data && 'totals' in query.data ? query.data.totals : undefined
  return (
    <section aria-label={m.approved_expense_summary()} className="ui-panel grid gap-3">
      <p>{m.approved_expense_summary_scope()}</p>
      <label>
        {m.application_ids()}
        <Textarea
          className="min-w-0"
          value={input}
          onChange={(event) => {
            setInput(event.target.value)
            setIds([])
          }}
        />
      </label>
      <Button
        disabled={!selected.length || selected.length > 30 || query.isFetching}
        onClick={() => setIds(selected)}
      >
        {m.generate_ledger()}
      </Button>
      {query.isError && <p role="alert">{failureText(query.error)}</p>}
      {totals && (
        <ul>
          {totals.map((total) => (
            <li key={total.currency}>
              {m.expense_total_count({
                currency: total.currency,
                amount: total.minorUnits,
                count: total.count,
              })}
            </li>
          ))}
        </ul>
      )}
      {totals?.length === 0 && <p>{m.no_matching_approved_expenses()}</p>}
    </section>
  )
}
