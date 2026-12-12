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
    pending: '待審',
    rejected: '已拒絕',
    withdrawn: '已撤回',
    executed: '已執行',
    reversed: '已沖銷',
  } as const
  return (
    <section className="ui-panel grid min-w-0 gap-3" aria-label="本人財務歷史">
      <Button
        type="button"
        variant="outline"
        data-operation-id="finance.request.history"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        本人財務歷史
      </Button>
      {open && (
        <>
          {query.isFetching && <p role="status">載入本人財務歷史…</p>}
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
                    <p>{new Date(row.submittedAt).toLocaleString()}</p>
                    {row.kind === 'claim' && row.state === 'pending' && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={mutation.isPending || mutation.isError}
                        onClick={() =>
                          mutation.mutate({ ...target, action: 'withdraw', version: row.version })
                        }
                      >
                        撤回本人請款
                      </Button>
                    )}
                    {row.transactionId && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={mutation.isPending || mutation.isError}
                        onClick={() => mutation.mutate({ ...target, action: 'reconcile' })}
                      >
                        核對本人交易
                      </Button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
          {records && !records.records.length && <p>此頁沒有本人財務紀錄。</p>}
          {mutation.data?.status === 'ok' && 'reconciliation' in mutation.data && (
            <p role="status">
              {
                {
                  matched: '原始交易與財務紀錄一致',
                  mismatch: '來源交易不一致',
                  'not-executed': '尚無已執行交易',
                }[mutation.data.reconciliation]
              }
            </p>
          )}
          {mutation.data?.status === 'ok' && 'record' in mutation.data && (
            <p role="status">操作已完成</p>
          )}
          {mutation.data && mutation.data.status !== 'ok' && (
            <p role="alert">{failureText(mutation.data)}</p>
          )}
          {mutation.isError && (
            <>
              <p role="alert">{failureText(mutation.error)}</p>
              {mutation.variables && (
                <Button variant="outline" onClick={() => mutation.mutate(mutation.variables!)}>
                  重送原操作
                </Button>
              )}
            </>
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => void query.refetch()}>
              重新讀取歷史
            </Button>
            {after && (
              <Button
                variant="outline"
                disabled={mutation.isPending || mutation.isError}
                onClick={() => setAfter(undefined)}
              >
                第一頁
              </Button>
            )}
            {records?.nextCursor && (
              <Button
                variant="outline"
                disabled={mutation.isPending || mutation.isError}
                onClick={() => setAfter(records.nextCursor ?? undefined)}
              >
                下一頁
              </Button>
            )}
          </div>
        </>
      )}
    </section>
  )
}
