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
      if (!target) throw Error('請輸入報銷 ID')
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
    <section className="grid gap-2" aria-label="報銷查閱">
      <label>
        報銷 ID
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
        查閱單筆報銷
      </Button>
      <Button
        disabled={!id.trim() || query.isFetching}
        onClick={() => setTarget({ id: id.trim(), summarize: true })}
      >
        彙總報銷
      </Button>
      {target && (
        <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>
          重讀報銷
        </Button>
      )}
      {query.isError && <p role="alert">{failureText(query.error)}</p>}
      {record && (
        <article>
          <h4>{record.description}</h4>
          <p>
            {record.currency} {record.amount}（最小貨幣單位）
          </p>
          <p>
            {record.state} · 版本 {record.version}
          </p>
        </article>
      )}
      {totals.map((total) => (
        <p key={total.currency}>
          {total.currency}：{total.minorUnits}（最小貨幣單位） · {total.count} 筆
        </p>
      ))}
    </section>
  )
}

export function PersonalExpenseReview({ subject }: { subject: string }) {
  const review = useMutation({
    mutationFn: (command: {
      id: string
      submitter: string
      version: number
      decision: 'approve' | 'reject'
    }) => operateExpenseClaim({ action: 'reviewPersonal', expectedSubject: subject, ...command }),
  })
  const record = review.data && 'record' in review.data ? review.data.record : undefined
  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        const decision = data.get('decision')
        if (decision !== 'approve' && decision !== 'reject') return
        review.mutate({
          id: String(data.get('id')).trim(),
          submitter: String(data.get('submitter')).trim(),
          version: Number(data.get('version')),
          decision,
        })
      }}
    >
      <p>輸入既有申報的 ID、申報人及版本；來源仍須驗證審核資格。</p>
      <fieldset disabled={review.isPending} className="grid gap-2">
        <label>
          報銷 ID
          <Input name="id" required />
        </label>
        <label>
          申報人 ID
          <Input name="submitter" required />
        </label>
        <label>
          報銷版本
          <Input name="version" type="number" min={1} step={1} required />
        </label>
        <label>
          決定
          <select name="decision">
            <option value="approve">核准</option>
            <option value="reject">駁回</option>
          </select>
        </label>
        <Button type="submit">提交審核決定</Button>
      </fieldset>
      {review.isError && <p role="alert">{failureText(review.error)}</p>}
      {review.isSuccess && (
        <p role="status">
          審核已提交{record ? '：' + record.state + ' · 版本 ' + record.version : ''}。
        </p>
      )}
    </form>
  )
}
