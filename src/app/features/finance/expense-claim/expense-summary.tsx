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
  const [ids, setIds] = useState<string[]>([])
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
    <section aria-label="已批准費用彙總" className="ui-panel grid gap-3">
      <p>僅統計指定且有權查閱的已批准費用，按原幣分列，不代表總帳或付款紀錄。</p>
      <label>
        申請 ID（以空白或換行分隔，最多 30 筆）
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
        產生帳表
      </Button>
      {query.isError && <p role="alert">{failureText(query.error)}</p>}
      {totals && (
        <ul>
          {totals.map((total) => (
            <li key={total.currency}>
              {total.currency}：{total.minorUnits}（最小貨幣單位） · {total.count} 筆
            </li>
          ))}
        </ul>
      )}
      {totals?.length === 0 && <p>沒有符合條件的已批准費用。</p>}
    </section>
  )
}
