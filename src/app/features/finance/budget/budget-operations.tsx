import * as v from 'valibot'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { failureText } from '../../../feedback/failure-text'
import {
  contract,
  type BudgetInput,
} from '../../../../contexts/finance/contracts/operations/budget/budget.contract'
import { run } from '../../../../routes/functions/finance/budget/budget.functions'

export type FinancialTarget = {
  enterpriseId: string
  organizationId?: string
  repositoryId?: string
}
type Action = BudgetInput['action']
const labels: Record<Action, string> = {
  create: '建立企業預算',
  read: '查閱預算',
  list: '下層預算清單',
  adjust: '調整企業預算',
  allocate: '撥配額度',
  reclaim: '收回額度',
  readHistorical: '查閱歷史額度',
  recover: '回收凍結額度',
}
import { budgetQueryScope } from '../query-keys'

function BudgetAction({
  subject,
  target,
  action,
  onCommitted,
}: {
  subject: string
  target: FinancialTarget
  action: Exclude<Action, 'list'>
  onCommitted?: () => Promise<unknown>
}) {
  const cache = useQueryClient()
  const historical = action === 'readHistorical' || action === 'recover'
  const rootOnly = action === 'create' || action === 'adjust'
  const childOnly = action === 'allocate' || action === 'reclaim' || historical
  const validScope =
    (!rootOnly || !target.organizationId) && (!childOnly || !!target.organizationId)
  const parent = target.repositoryId
    ? { enterpriseId: target.enterpriseId, organizationId: target.organizationId }
    : { enterpriseId: target.enterpriseId }
  const base = { expectedSubject: subject, ...target }
  const current = useQuery({
    queryKey: [...budgetQueryScope(subject), target],
    queryFn: () => run({ data: { ...base, action: 'read' } }),
    enabled: validScope && !historical,
    retry: false,
  })
  const parentQuery = useQuery({
    queryKey: [...budgetQueryScope(subject), parent],
    queryFn: () => run({ data: { expectedSubject: subject, ...parent, action: 'read' } }),
    enabled: validScope && !historical && childOnly,
    retry: false,
  })
  const [inputError, setInputError] = useState(false)
  const mutation = useMutation({
    mutationFn: (data: BudgetInput) => run({ data }),
    onSuccess: async (result) => {
      if (result.status !== 'ok' || !('receipt' in result)) return
      await cache.invalidateQueries({ queryKey: budgetQueryScope(subject) })
      await onCommitted?.()
    },
  })
  const budget = current.data && 'budget' in current.data ? current.data.budget : undefined
  const parentBudget =
    parentQuery.data && 'budget' in parentQuery.data ? parentQuery.data.budget : undefined
  if (!validScope) return <p>請選擇符合此操作的企業或下層預算範圍。</p>
  function reread() {
    void current.refetch()
    if (childOnly && !historical) void parentQuery.refetch()
  }
  const result = historical ? mutation.data : current.data
  const record = result && 'budget' in result ? result.budget : undefined
  return (
    <section aria-label={labels[action]} className="ui-panel grid min-w-0 gap-3">
      {record && (
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <dt>核定容量</dt>
          <dd>{record.capacity.toLocaleString()} P</dd>
          <dt>下層撥配</dt>
          <dd>{record.allocated.toLocaleString()} P</dd>
          <dt>本層直接消耗</dt>
          <dd>{record.consumed.toLocaleString()} P</dd>
          <dt>可用預算</dt>
          <dd>{result && 'available' in result ? result.available.toLocaleString() : '—'} P</dd>
          <dt>版本</dt>
          <dd>{record.version}</dd>
          <dt>歸附／所有權世代</dt>
          <dd>
            {record.affiliationVersion} / {record.ownerGeneration}
          </dd>
        </dl>
      )}
      {!historical && current.data && current.data.status !== 'ok' && (
        <p role="status">
          {current.data.status === 'not-found' ? '此範圍尚無預算' : failureText(current.data)}
        </p>
      )}
      {!historical && (
        <Button
          variant="outline"
          type="button"
          onClick={reread}
          disabled={current.isFetching || mutation.isPending}
        >
          重新讀取預算
        </Button>
      )}
      {parentBudget && childOnly && !historical && (
        <p>
          上層可用額度{' '}
          {parentQuery.data && 'available' in parentQuery.data ? parentQuery.data.available : '—'} P
          · 版本 {parentBudget.version}
        </p>
      )}
      {action !== 'read' && (
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            const fields = new FormData(event.currentTarget)
            const number = (key: string) => Number(fields.get(key))
            const common = { ...base, action }
            let input: unknown
            if (historical) {
              const identity = {
                ...common,
                affiliationVersion: number('affiliationVersion'),
                ownerGeneration: number('ownerGeneration'),
              }
              input =
                action === 'readHistorical'
                  ? identity
                  : {
                      ...identity,
                      amount: number('amount'),
                      version: number('version'),
                      parentVersion: number('parentVersion'),
                      requestId: crypto.randomUUID(),
                    }
            } else if (action === 'create')
              input = { ...common, amount: number('amount'), requestId: crypto.randomUUID() }
            else if (action === 'adjust')
              input = {
                ...common,
                amount: number('amount'),
                version: budget?.version,
                requestId: crypto.randomUUID(),
              }
            else
              input = {
                ...common,
                amount: number('amount'),
                version: budget?.version ?? 0,
                parentVersion: parentBudget?.version,
                requestId: crypto.randomUUID(),
              }
            const parsed = v.safeParse(contract.input, input)
            setInputError(!parsed.success)
            if (parsed.success) mutation.mutate(parsed.output)
          }}
        >
          {action === 'create' && (
            <p className="text-sm text-muted-foreground">
              建立後，此企業的新積分發放必須使用指定預算。
            </p>
          )}
          {historical && (
            <>
              <label className="grid gap-1">
                原歸附世代
                <Input name="affiliationVersion" type="number" min={0} step={1} required />
              </label>
              <label className="grid gap-1">
                原所有權世代
                <Input
                  name="ownerGeneration"
                  type="number"
                  min={0}
                  step={1}
                  defaultValue={0}
                  required
                />
              </label>
            </>
          )}
          {action === 'recover' && (
            <>
              <label className="grid gap-1">
                原預算版本
                <Input name="version" type="number" min={1} step={1} required />
              </label>
              <label className="grid gap-1">
                原父層版本
                <Input name="parentVersion" type="number" min={1} step={1} required />
              </label>
            </>
          )}
          {action !== 'readHistorical' && (
            <label className="grid gap-1">
              Points 數量
              <Input
                name="amount"
                type="number"
                min={1}
                max={Number.MAX_SAFE_INTEGER}
                step={1}
                required
              />
            </label>
          )}
          <Button
            type="submit"
            disabled={
              mutation.isPending ||
              mutation.isError ||
              (!historical &&
                (current.isFetching ||
                  current.isError ||
                  !current.data ||
                  (action === 'create'
                    ? current.data.status !== 'not-found'
                    : action === 'adjust'
                      ? !budget
                      : !parentBudget ||
                        parentQuery.isFetching ||
                        (action === 'reclaim' && !budget))))
            }
          >
            {labels[action]}
          </Button>
        </form>
      )}
      {inputError && <p role="alert">請確認範圍、整數數量及版本。</p>}
      {mutation.variables && 'requestId' in mutation.variables && (
        <p className="text-xs break-all">操作識別 {mutation.variables.requestId}</p>
      )}
      {mutation.isError && (
        <>
          <p role="alert">
            {failureText(mutation.error)}。請重送同一意圖以確認結果，不要另建操作。
          </p>
          {mutation.variables && (
            <Button variant="outline" onClick={() => mutation.mutate(mutation.variables!)}>
              重送原操作
            </Button>
          )}
        </>
      )}
      {mutation.data?.status === 'ok' && 'receipt' in mutation.data && (
        <p role="status">操作已完成 · 回執 {mutation.data.receipt.requestId}</p>
      )}
      {mutation.data && mutation.data.status !== 'ok' && (
        <p role="alert">{failureText(mutation.data)}</p>
      )}
      {current.isError && !historical && <p role="alert">{failureText(current.error)}</p>}
      {parentQuery.isError && childOnly && !historical && (
        <p role="alert">{failureText(parentQuery.error)}</p>
      )}
    </section>
  )
}

/** Bounded source listing, including historical allocations, without a client rollup. */
function BudgetList({ subject, target }: { subject: string; target: FinancialTarget }) {
  const [generation, setGeneration] = useState('')
  const [selection, setSelection] = useState<{ affiliationVersion?: number }>()
  const [after, setAfter] = useState<string>()
  const query = useQuery({
    queryKey: [...budgetQueryScope(subject), 'allocations', target, selection, after ?? null],
    enabled: !!selection && !target.repositoryId,
    queryFn: () =>
      run({ data: { ...target, expectedSubject: subject, action: 'list', ...selection, after } }),
    retry: false,
  })
  if (target.repositoryId) return <p>請選擇企業或組織父層預算。</p>
  const result = query.data && 'records' in query.data ? query.data : undefined
  return (
    <section className="ui-panel grid min-w-0 gap-3" aria-label="下層預算清單">
      <form
        className="grid gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          setAfter(undefined)
          setSelection(generation.trim() ? { affiliationVersion: Number(generation) } : {})
        }}
      >
        {target.organizationId && (
          <label className="grid gap-1">
            原歸附世代（留空為目前世代）
            <Input
              type="number"
              min={0}
              step={1}
              value={generation}
              onChange={(e) => {
                setGeneration(e.target.value)
                setSelection(undefined)
              }}
            />
          </label>
        )}
        <Button type="submit" disabled={query.isFetching}>
          查詢下層預算
        </Button>
      </form>
      {query.isFetching && <p role="status">載入下層預算…</p>}
      {query.isError && <p role="alert">{failureText(query.error)}</p>}
      {query.data && query.data.status !== 'ok' && <p role="alert">{failureText(query.data)}</p>}
      {result && (
        <ul className="resource-list">
          {result.records.map(({ budget, available }) => (
            <li
              className="resource-list-row grid gap-1 text-sm"
              key={JSON.stringify([
                budget.enterpriseId,
                budget.organizationId,
                budget.repositoryId,
                budget.affiliationVersion,
                budget.ownerGeneration,
              ])}
            >
              <p className="break-all font-medium">
                {budget.repositoryId ?? budget.organizationId}
              </p>
              <p>
                核定 {budget.capacity} P · 下層 {budget.allocated} P · 本層直接消耗{' '}
                {budget.consumed} P
              </p>
              <p>
                可用 {available} P · 版本 {budget.version} · 原世代 {budget.affiliationVersion}/
                {budget.ownerGeneration}
              </p>
            </li>
          ))}
        </ul>
      )}
      {result && !result.records.length && <p>此頁無直接撥配紀錄。</p>}
      <div className="flex flex-wrap gap-2">
        {selection && (
          <Button type="button" variant="outline" onClick={() => void query.refetch()}>
            重新讀取清單
          </Button>
        )}
        {after && (
          <Button type="button" variant="outline" onClick={() => setAfter(undefined)}>
            第一頁
          </Button>
        )}
        {result?.nextCursor && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setAfter(result.nextCursor ?? undefined)}
          >
            下一頁
          </Button>
        )}
      </div>
    </section>
  )
}

/** Manual operation selection is independent of the page and loads queries only for the selected intent. */
export function BudgetOperations({
  subject,
  target,
  actions,
  onCommitted,
}: {
  subject: string
  target: FinancialTarget
  actions: readonly Action[]
  onCommitted?: () => Promise<unknown>
}) {
  const [action, select] = useState<Action>()
  return (
    <section className="grid min-w-0 gap-3" aria-label="預算操作">
      <div role="group" aria-label="預算具名操作" className="flex flex-wrap gap-2">
        {actions.map((intent) => (
          <Button
            key={intent}
            type="button"
            variant={action === intent ? 'default' : 'outline'}
            data-operation-id={contract.actions[intent].operationId}
            aria-pressed={action === intent}
            onClick={() => select(intent)}
          >
            {labels[intent]}
          </Button>
        ))}
      </div>
      {action === 'list' && (
        <BudgetList key={JSON.stringify([subject, target])} subject={subject} target={target} />
      )}
      {action && action !== 'list' && (
        <BudgetAction
          key={JSON.stringify([subject, target, action])}
          subject={subject}
          target={target}
          action={action}
          onCommitted={onCommitted}
        />
      )}
    </section>
  )
}
