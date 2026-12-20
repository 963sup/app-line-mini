import { expenseSummaryKey } from '../finance-query-keys.model'
import type { ExpenseClaimScope } from '../finance-query-keys.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Textarea } from '@/interfaces/shadcn/components/ui/textarea'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { failureText } from '../../../feedback/feedback-failure-text.model'
import { operateExpenseClaim } from './finance-operate-expense-claim.model'

/** Summarizes only explicitly selected, source-authorized approved claims, not a general ledger. */
export function ExpenseSummary({ scope }: { scope: ExpenseClaimScope }) {
  const [input, setInput] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const selection = expenseSummaryKey(scope, input.split(/\s+/).filter(Boolean))
  const count = selection[2].length
  const query = useQuery({
    queryKey: submitted ? selection : expenseSummaryKey(scope, []),
    enabled: submitted,
    queryFn: ({ signal, queryKey: [, target, ids] }) =>
      operateExpenseClaim(
        {
          action: 'summarize',
          references: ids.map((id) => ({
            ownerId: target.ownerId,
            repositoryId: target.repositoryId,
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
            setSubmitted(false)
          }}
        />
      </label>
      <Button
        disabled={!count || count > 30 || query.isFetching}
        onClick={() => {
          if (submitted) void query.refetch()
          else setSubmitted(true)
        }}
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
