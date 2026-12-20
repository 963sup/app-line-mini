import { visibleResult } from '../../../query/query-policy.model'
import { refreshFamilies } from '../../../query/query-refresh.model'
import { expenseClaimListKey, expenseClaimViews } from '../finance-query-keys.model'
import type { ExpenseClaimScope } from '../finance-query-keys.model'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import { currencyFormatter } from '@/interfaces/app/i18n/i18n-formatting.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { useState } from 'react'
import type { ReactNode, SubmitEvent } from 'react'
import {
  infiniteQueryOptions,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { failureText } from '../../../feedback/feedback-failure-text.model'
import {
  expenseCurrencies,
  expenseDecimal,
  expenseMinorUnits,
  isExpenseCurrency,
} from '../../../../../contexts/operations/contracts/resource-client.api'
import { operateExpenseClaim } from './finance-operate-expense-claim.model'
import type { ExpenseClaimInput } from './finance-operate-expense-claim.model'

type Write = Extract<ExpenseClaimInput, { action: 'submit' | 'approve' | 'reject' }>

/** Restricts visible actions by page intent; source authorization remains authoritative. */
export function RepositoryExpenseClaims({
  scope,
  evidencePicker,
  mode = 'all',
  onChanged,
}: {
  scope: ExpenseClaimScope
  evidencePicker?: ReactNode
  mode?: 'all' | 'application' | 'review' | 'progress'
  onChanged?: () => Promise<void>
}) {
  const client = useQueryClient()
  const query = visibleResult(
    useInfiniteQuery(
      infiniteQueryOptions({
        queryKey: expenseClaimListKey(scope),
        initialPageParam: null as string | null,
        queryFn: async ({ pageParam, signal }) => {
          const result = await operateExpenseClaim(
            { ...scope, action: 'list', cursor: pageParam ?? undefined },
            signal,
          )
          if (!('rows' in result)) throw new Error('Missing expense claim list')
          return result
        },
        getNextPageParam: (page) => page.nextCursor ?? undefined,
      }),
    ),
  )
  const [draftId, setDraftId] = useState<string>()
  const [formError, setFormError] = useState<string>()
  const change = useMutation({
    networkMode: 'always',
    mutationFn: (command: Write) => operateExpenseClaim(command),
    onSuccess: () => setDraftId(undefined),
    onSettled: () =>
      Promise.all([refreshFamilies(client, expenseClaimViews(scope)), onChanged?.()]),
  })
  const canWrite = query.data?.pages[0]?.canWrite
  const rows = query.data?.pages.flatMap((page) => page.rows) ?? []

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draftId || change.isPending) return
    const data = new FormData(event.currentTarget)
    const currency = data.get('currency')
    if (!isExpenseCurrency(currency)) return
    const amount = expenseMinorUnits(formText(data.get('amount')).trim(), currency)
    const evidence = {
      fileId: formText(data.get('fileId')),
      revisionId: formText(data.get('revisionId')),
    }
    if (amount === undefined || !evidence.fileId || !evidence.revisionId) {
      setFormError(m.validation_expense_amount_receipt())
      return
    }
    setFormError(undefined)
    change.mutate({
      ...scope,
      id: draftId,
      action: 'submit',
      description: formText(data.get('title')).trim(),
      amount,
      currency,
      evidence,
    })
  }

  return (
    <section
      aria-label={m.expense_operations()}
      className={mode === 'all' ? 'grid gap-2' : 'ui-panel grid gap-3'}
    >
      <h3>
        {mode === 'review'
          ? m.pending_review_list()
          : mode === 'progress'
            ? m.expense_progress()
            : m.expense_application()}
      </h3>
      {query.isPending && <p role="status">{m.loading_expenses()}</p>}
      {query.isError && <p role="alert">{failureText(query.error)}</p>}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
      {formError && <p role="alert">{formError}</p>}
      {(mode === 'all' || mode === 'application') && canWrite && !draftId && (
        <Button variant="outline" onClick={() => setDraftId(crypto.randomUUID())}>
          {m.create_application()}
        </Button>
      )}
      {(mode === 'all' || mode === 'application') && canWrite && draftId && (
        <form
          key={draftId}
          className="grid gap-3"
          aria-label={m.expense_application()}
          onSubmit={submit}
        >
          <label>
            {m.name()} <Input name="title" required maxLength={512} />
          </label>
          <label>
            {m.currency()}{' '}
            <NativeSelect className="w-full max-w-full" name="currency">
              {expenseCurrencies.map((currency) => (
                <NativeSelectOption key={currency}>{currency}</NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
          <label>
            {m.application_amount()}{' '}
            <Input name="amount" required inputMode="decimal" maxLength={12} />
          </label>
          {evidencePicker}
          <div className="flex gap-2">
            <Button type="submit" disabled={change.isPending}>
              {m.pin_evidence_submit()}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={change.isPending}
              onClick={() => setDraftId(undefined)}
            >
              {m.back()}
            </Button>
          </div>
        </form>
      )}
      {change.isSuccess && <p role="status">{m.operation_completed()}</p>}
      {mode !== 'application' && (
        <ul className="resource-list">
          {rows
            .filter(({ expense }) => mode !== 'review' || expense.canReview)
            .map(({ id, title, version, expense }) => (
              <li key={id} className="resource-list-row">
                <strong>{title}</strong>
                <span>
                  {currencyFormatter(expense.currency).format(
                    expenseDecimal(expense.amount, expense.currency),
                  )}
                  {' · ' +
                    { pending: m.pending_review(), approved: m.approved(), rejected: m.rejected() }[
                      expense.state
                    ]}
                </span>
                {(mode === 'all' || mode === 'review') && expense.canReview && (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={change.isPending}
                      onClick={() => change.mutate({ ...scope, id, version, action: 'approve' })}
                    >
                      {m.approve()}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={change.isPending}
                      onClick={() => change.mutate({ ...scope, id, version, action: 'reject' })}
                    >
                      {m.reject()}
                    </Button>
                  </div>
                )}
              </li>
            ))}
        </ul>
      )}
      {mode !== 'application' && query.data && query.hasNextPage && (
        <Button
          variant="outline"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {m.load_more()}
        </Button>
      )}
    </section>
  )
}
