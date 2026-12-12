import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { useState, type FormEvent, type ReactNode } from 'react'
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
import { operateExpenseClaim, type Command } from './operation'

type Scope = { subject: string; ownerId: string; repositoryId: string }
type Write = Extract<Command, { action: 'submit' | 'approve' | 'reject' }>

export const repositoryExpenseClaimsKey = (subject: string) =>
  ['finance.expenseClaim.list', subject] as const

export function useRepositoryExpenseClaims(scope: Scope) {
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
  onChanged?(): Promise<void>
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
    const amount = expenseMinorUnits(String(data.get('amount')).trim(), currency)
    const evidence = {
      fileId: String(data.get('fileId') ?? ''),
      revisionId: String(data.get('revisionId') ?? ''),
    }
    if (amount === undefined || !evidence.fileId || !evidence.revisionId) {
      setFormError('請輸入有效的原幣金額並選擇固定收據版次。')
      return
    }
    setFormError(undefined)
    change.mutate({
      ...scope,
      id: draftId,
      action: 'submit',
      description: String(data.get('title')).trim(),
      amount,
      currency,
      evidence,
    })
  }

  return (
    <section
      aria-label="費用操作"
      className={mode === 'all' ? 'grid gap-2' : 'ui-panel grid gap-3'}
    >
      <h3>{mode === 'review' ? '待審批清單' : mode === 'progress' ? '費用進度' : '費用申請'}</h3>
      {query.isPending && <p role="status">載入費用…</p>}
      {query.isError && <p role="alert">{failureText(query.error)}</p>}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
      {formError && <p role="alert">{formError}</p>}
      {(mode === 'all' || mode === 'application') && canWrite && !draftId && (
        <Button variant="outline" onClick={() => setDraftId(crypto.randomUUID())}>
          建立申請
        </Button>
      )}
      {(mode === 'all' || mode === 'application') && canWrite && draftId && (
        <form key={draftId} className="grid gap-3" aria-label="費用申請" onSubmit={submit}>
          <label>
            名稱 <Input name="title" required maxLength={512} />
          </label>
          <label>
            幣別{' '}
            <NativeSelect className="w-full max-w-full" name="currency">
              <NativeSelectOption>TWD</NativeSelectOption>
              <NativeSelectOption>USD</NativeSelectOption>
              <NativeSelectOption>JPY</NativeSelectOption>
            </NativeSelect>
          </label>
          <label>
            申請金額 <Input name="amount" required inputMode="decimal" maxLength={12} />
          </label>
          {evidencePicker}
          <div className="flex gap-2">
            <Button type="submit" disabled={change.isPending}>
              固定憑證並送出
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={change.isPending}
              onClick={() => setDraftId(undefined)}
            >
              返回
            </Button>
          </div>
        </form>
      )}
      {change.isSuccess && <p role="status">操作已完成</p>}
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
                  {new Intl.NumberFormat('zh-TW', {
                    style: 'currency',
                    currency: expense.currency,
                    currencyDisplay: 'code',
                  }).format(expense.amount / (expense.currency === 'JPY' ? 1 : 100))}
                  {' · ' +
                    { pending: '待審批', approved: '已批准', rejected: '已拒絕' }[expense.state]}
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
                        批准
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={change.isPending}
                        onClick={() => change.mutate({ ...scope, id, version, action: 'reject' })}
                      >
                        拒絕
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
          載入更多
        </Button>
      )}
    </section>
  )
}
