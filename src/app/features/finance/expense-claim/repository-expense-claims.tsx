import { formText } from '@/shadcn/lib/form-text'
import { currencyFormatter } from '@/app/i18n/formatting'
import * as m from '@/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
  infiniteQueryOptions,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { failureText } from '../../../feedback/failure-text'
import { expenseMinorUnits } from '../../../../contexts/finance/contracts/client'
import { operateExpenseClaim } from './operation'
import type { Command } from './operation'

type Scope = { subject: string; ownerId: string; repositoryId: string }
type Write = Extract<Command, { action: 'submit' | 'approve' | 'reject' }>

export const repositoryExpenseClaimsKey = (subject: string) =>
  ['finance.expenseClaim.list', subject] as const

function useRepositoryExpenseClaims(scope: Scope) {
  return useInfiniteQuery(
    infiniteQueryOptions({
      queryKey: [...repositoryExpenseClaimsKey(scope.subject), scope] as const,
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
  )
}

/** Restricts visible actions by page intent; source authorization remains authoritative. */
export function RepositoryExpenseClaims({
  scope,
  evidencePicker,
  mode = 'all',
  onChanged,
}: {
  scope: Scope
  evidencePicker?: ReactNode
  mode?: 'all' | 'application' | 'review' | 'progress'
  onChanged?: () => Promise<void>
}) {
  const client = useQueryClient()
  const query = useRepositoryExpenseClaims(scope)
  const [draftId, setDraftId] = useState<string>()
  const [formError, setFormError] = useState<string>()
  const change = useMutation({
    mutationFn: (command: Write) => operateExpenseClaim(command),
    onSuccess: () => setDraftId(undefined),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: repositoryExpenseClaimsKey(scope.subject) }),
        client.invalidateQueries({ queryKey: ['finance', 'user-expense-claims', scope.subject] }),
        onChanged?.(),
      ]),
  })
  const canWrite = query.data?.pages[0]?.canWrite
  const rows = query.data?.pages.flatMap((page) => page.rows) ?? []

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draftId || change.isPending) return
    const data = new FormData(event.currentTarget)
    const currency = data.get('currency')
    if (currency !== 'TWD' && currency !== 'USD' && currency !== 'JPY') return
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
              <NativeSelectOption>TWD</NativeSelectOption>
              <NativeSelectOption>USD</NativeSelectOption>
              <NativeSelectOption>JPY</NativeSelectOption>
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
            .filter(
              ({ expense }) =>
                mode !== 'review' || (expense.canReview && expense.state === 'pending'),
            )
            .map(({ id, title, version, expense }) => (
              <li key={id} className="resource-list-row">
                <strong>{title}</strong>
                <span>
                  {currencyFormatter(expense.currency).format(
                    expense.amount / (expense.currency === 'JPY' ? 1 : 100),
                  )}
                  {' · ' +
                    { pending: m.pending_review(), approved: m.approved(), rejected: m.rejected() }[
                      expense.state
                    ]}
                </span>
                {(mode === 'all' || mode === 'review') &&
                  expense.canReview &&
                  expense.state === 'pending' && (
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
      {mode !== 'application' && query.hasNextPage && (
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
