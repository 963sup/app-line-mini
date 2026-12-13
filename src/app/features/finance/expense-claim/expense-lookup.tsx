import * as m from '@/app/i18n/generated/messages.js'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { failureText } from '@/app/feedback/failure-text'

type Scope = { subject: string; ownerId: string; repositoryId: string }
import { useMutation } from '@tanstack/react-query'
import { operateExpenseClaim } from './operation'

export function ExpenseLookup({ scope }: { scope: Scope }) {
  const [id, setId] = useState('')
  const [target, setTarget] = useState<{ id: string; summarize: boolean }>()
  const query = useQuery({
    queryKey: ['finance.expenseClaim.lookup', scope, target],
    enabled: !!target,
    retry: false,
    queryFn: ({ signal }) => {
      if (!target) throw Error(m.validation_application_id())
      return operateExpenseClaim(
        target.summarize
          ? {
              action: 'summarize',
              references: [
                { ownerId: scope.ownerId, repositoryId: scope.repositoryId, id: target.id },
              ],
            }
          : { ...scope, action: 'read', id: target.id },
        signal,
      )
    },
  })
  const record =
    query.data && !query.isError && 'record' in query.data ? query.data.record : undefined
  const totals = query.data && !query.isError && 'totals' in query.data ? query.data.totals : []
  return (
    <section className="grid gap-2" aria-label={m.reimbursement_view()}>
      <label>
        {m.application_id()}
        <Input
          value={id}
          onChange={(event) => {
            setId(event.target.value)
            setTarget(undefined)
          }}
        />
      </label>
      <Button
        disabled={!id.trim() || query.isFetching}
        onClick={() => setTarget({ id: id.trim(), summarize: false })}
      >
        {m.view_reimbursement()}
      </Button>
      <Button
        disabled={!id.trim() || query.isFetching}
        onClick={() => setTarget({ id: id.trim(), summarize: true })}
      >
        {m.summarize_reimbursements()}
      </Button>
      {target && (
        <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>
          {m.reload_reimbursements()}
        </Button>
      )}
      {query.isError && <p role="alert">{failureText(query.error)}</p>}
      {record && (
        <article>
          <h4>{record.description}</h4>
          <p>{m.minor_currency_amount({ currency: record.currency, amount: record.amount })}</p>
          <p>
            {record.state}
            {m.version_suffix({ version: record.version })}
          </p>
        </article>
      )}
      {totals.map((total) => (
        <p key={total.currency}>
          {m.expense_total_count({
            currency: total.currency,
            amount: total.minorUnits,
            count: total.count,
          })}
        </p>
      ))}
    </section>
  )
}

/** Submits an explicit approval or rejection through the source contract. */
export function PersonalExpenseReview({
  subject,
  action,
}: {
  subject: string
  action: 'approvePersonal' | 'rejectPersonal'
}) {
  const review = useMutation({
    mutationFn: (command: { id: string; submitter: string; version: number }) =>
      operateExpenseClaim({
        action,
        expectedSubject: subject,
        ...command,
      }),
  })
  const record = review.data && 'record' in review.data ? review.data.record : undefined
  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        review.mutate({
          id: String(data.get('id')).trim(),
          submitter: String(data.get('submitter')).trim(),
          version: Number(data.get('version')),
        })
      }}
    >
      <p>{m.claim_review_input()}</p>
      <fieldset disabled={review.isPending} className="grid gap-2">
        <label>
          {m.application_id()}
          <Input name="id" required />
        </label>
        <label>
          {m.claimant_id()}
          <Input name="submitter" required />
        </label>
        <label>
          {m.application_version()}
          <Input name="version" type="number" min={1} step={1} required />
        </label>
        <Button type="submit">
          {action === 'approvePersonal' ? m.approve_application() : m.reject_application()}
        </Button>
      </fieldset>
      {review.isError && <p role="alert">{failureText(review.error)}</p>}
      {review.isSuccess && (
        <p role="status">
          {m.review_submitted()}
          {record ? '：' + record.state + m.version_suffix({ version: record.version }) : ''}。
        </p>
      )}
    </form>
  )
}
