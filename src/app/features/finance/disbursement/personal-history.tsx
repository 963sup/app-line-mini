import { formatDateTime } from '@/app/i18n/formatting'
import * as m from '@/app/i18n/generated/messages.js'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { failureText } from '../../../feedback/failure-text'
import type { DisbursementInput } from '../../../../contexts/finance/contracts/operations/disbursement/disbursement.contract'
import { run } from '../../../../routes/functions/finance/disbursement/disbursement.functions'
import { disbursementQueryScope } from '../query-keys'

/** The holder can read and close their own old unpaid intent without regaining source authority. */
export function PersonalFinancialHistory({ subject }: { subject: string }) {
  const cache = useQueryClient()
  const [open, setOpen] = useState(false)
  const [after, setAfter] = useState<string>()
  const query = useQuery({
    queryKey: [...disbursementQueryScope(subject), 'history', after ?? null],
    queryFn: () => run({ data: { expectedSubject: subject, action: 'history', after } }),
    enabled: open,
    retry: false,
  })
  const mutation = useMutation({
    mutationFn: (data: DisbursementInput) => run({ data }),
    onSuccess: async (result) => {
      if (result.status === 'ok')
        await cache.invalidateQueries({ queryKey: disbursementQueryScope(subject) })
    },
  })
  const records =
    query.data && 'records' in query.data && !query.isFetching && !query.isError
      ? query.data
      : undefined
  const labels = {
    get pending() {
      return m.label_pending_review()
    },
    get rejected() {
      return m.rejected()
    },
    get withdrawn() {
      return m.label_withdrawn()
    },
    get executed() {
      return m.label_executed()
    },
    get reversed() {
      return m.label_reversed()
    },
  } as const
  return (
    <section className="ui-panel grid min-w-0 gap-3" aria-label={m.my_financial_history()}>
      <Button
        type="button"
        variant="outline"
        data-operation-id="finance.request.history"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {m.my_financial_history()}
      </Button>
      {open && (
        <>
          {query.isFetching && <p role="status">{m.loading_financial_history()}</p>}
          {query.isError && <p role="alert">{failureText(query.error)}</p>}
          {query.data && query.data.status !== 'ok' && (
            <p role="alert">{failureText(query.data)}</p>
          )}
          {records && (
            <ul className="resource-list">
              {records.records.map((row) => {
                const target = {
                  expectedSubject: subject,
                  enterpriseId: row.enterpriseId,
                  organizationId: row.organizationId,
                  repositoryId: row.repositoryId,
                  id: row.id,
                }
                return (
                  <li
                    key={row.enterpriseId + ':' + row.id}
                    className="resource-list-row grid gap-2 text-sm"
                  >
                    <p className="font-medium">
                      {row.reason} · {row.amount} P · {labels[row.state]}
                    </p>
                    <p className="break-all">
                      {row.repositoryId ?? row.organizationId ?? row.enterpriseId}
                    </p>
                    <p>{formatDateTime(row.submittedAt)}</p>
                    {row.kind === 'claim' && row.state === 'pending' && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={mutation.isPending || mutation.isError}
                        onClick={() =>
                          mutation.mutate({ ...target, action: 'withdraw', version: row.version })
                        }
                      >
                        {m.withdraw_my_claim()}
                      </Button>
                    )}
                    {row.transactionId && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={mutation.isPending || mutation.isError}
                        onClick={() => mutation.mutate({ ...target, action: 'reconcile' })}
                      >
                        {m.verify_my_transaction()}
                      </Button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
          {records && !records.records.length && <p>{m.no_personal_financial_records()}</p>}
          {mutation.data?.status === 'ok' && 'reconciliation' in mutation.data && (
            <p role="status">
              {
                {
                  matched: m.original_transaction_consistent(),
                  mismatch: m.source_transaction_mismatch(),
                  'not-executed': m.no_executed_transactions(),
                }[mutation.data.reconciliation]
              }
            </p>
          )}
          {mutation.data?.status === 'ok' && 'record' in mutation.data && (
            <p role="status">{m.operation_completed()}</p>
          )}
          {mutation.data && mutation.data.status !== 'ok' && (
            <p role="alert">{failureText(mutation.data)}</p>
          )}
          {mutation.isError && (
            <>
              <p role="alert">{failureText(mutation.error)}</p>
              {mutation.variables && (
                <Button variant="outline" onClick={() => mutation.mutate(mutation.variables!)}>
                  {m.replay_operation()}
                </Button>
              )}
            </>
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => void query.refetch()}>
              {m.reload_history()}
            </Button>
            {after && (
              <Button
                variant="outline"
                disabled={mutation.isPending || mutation.isError}
                onClick={() => setAfter(undefined)}
              >
                {m.first_page()}
              </Button>
            )}
            {records?.nextCursor && (
              <Button
                variant="outline"
                disabled={mutation.isPending || mutation.isError}
                onClick={() => setAfter(records.nextCursor ?? undefined)}
              >
                {m.next_page()}
              </Button>
            )}
          </div>
        </>
      )}
    </section>
  )
}
