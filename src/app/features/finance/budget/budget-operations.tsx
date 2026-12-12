import * as v from 'valibot'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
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
  action: Exclude<Action, 'list' | 'readHistorical' | 'recover'>
  onCommitted?: () => Promise<unknown>
}) {
  const cache = useQueryClient()
  const rootOnly = action === 'create' || action === 'adjust'
  const childOnly = action === 'allocate' || action === 'reclaim'
  const validScope =
    (!rootOnly || !target.organizationId) && (!childOnly || !!target.organizationId)
  const parent = target.repositoryId
    ? { enterpriseId: target.enterpriseId, organizationId: target.organizationId }
    : { enterpriseId: target.enterpriseId }
  const base = { expectedSubject: subject, ...target }
  const current = useQuery({
    queryKey: [...budgetQueryScope(subject), target],
    queryFn: () => run({ data: { ...base, action: 'read' } }),
    enabled: validScope,
    retry: false,
  })
  const parentQuery = useQuery({
    queryKey: [...budgetQueryScope(subject), parent],
    queryFn: () => run({ data: { expectedSubject: subject, ...parent, action: 'read' } }),
    enabled: validScope && childOnly,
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
  const generation =
    budget ?? (current.data && 'affiliationVersion' in current.data ? current.data : undefined)
  const parentBudget =
    parentQuery.data && 'budget' in parentQuery.data ? parentQuery.data.budget : undefined
  if (!validScope) return <p>請選擇符合此操作的企業或下層預算範圍。</p>
  function reread() {
    void current.refetch()
    if (childOnly) void parentQuery.refetch()
  }
  const result = current.isFetching || current.isError ? undefined : current.data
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
      {current.data && current.data.status !== 'ok' && (
        <p role="status">
          {current.data.status === 'not-found' ? '此範圍尚無預算' : failureText(current.data)}
        </p>
      )}
      {
        <Button
          variant="outline"
          type="button"
          onClick={reread}
          disabled={current.isFetching || mutation.isPending}
        >
          重新讀取預算
        </Button>
      }
      {parentBudget && childOnly && (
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
            if (action === 'create')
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
                affiliationVersion: generation?.affiliationVersion,
                ownerGeneration: generation?.ownerGeneration,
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
          {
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
          }
          <Button
            type="submit"
            disabled={
              mutation.isPending ||
              mutation.isError ||
              current.isFetching ||
              current.isError ||
              !current.data ||
              (action === 'create'
                ? current.data.status !== 'not-found'
                : action === 'adjust'
                  ? !budget
                  : !parentBudget ||
                    parentQuery.isFetching ||
                    (action === 'reclaim' && !budget) ||
                    !generation)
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
      {current.isError && <p role="alert">{failureText(current.error)}</p>}
      {parentQuery.isError && childOnly && <p role="alert">{failureText(parentQuery.error)}</p>}
    </section>
  )
}

/** Select a funded child by source record; the recovery command uses the observed versions. */
function BudgetList({
  subject,
  target,
  action,
  onCommitted,
}: {
  subject: string
  target: FinancialTarget
  action: 'list' | 'readHistorical' | 'recover'
  onCommitted?: () => Promise<unknown>
}) {
  const cache = useQueryClient()
  const [started, setStarted] = useState(false)
  const [oldParent, setOldParent] = useState(false)
  const [generation, setGeneration] = useState<number>()
  const [rootAfter, setRootAfter] = useState<string>()
  const [after, setAfter] = useState<string>()
  const [selectedKey, setSelectedKey] = useState('')
  const parent = {
    enterpriseId: target.enterpriseId,
    ...(target.organizationId && { organizationId: target.organizationId }),
  }
  const base = { expectedSubject: subject, ...parent }
  const root = useQuery({
    queryKey: [
      ...budgetQueryScope(subject),
      'historical-parents',
      target.enterpriseId,
      rootAfter ?? null,
    ],
    enabled: !!target.organizationId && oldParent,
    queryFn: () =>
      run({
        data: {
          expectedSubject: subject,
          enterpriseId: target.enterpriseId,
          action: 'list',
          after: rootAfter,
        },
      }),
    retry: false,
  })
  const query = useQuery({
    queryKey: [
      ...budgetQueryScope(subject),
      'allocations',
      parent,
      generation ?? null,
      after ?? null,
    ],
    enabled: started && (!oldParent || generation !== undefined),
    queryFn: () =>
      run({ data: { ...base, action: 'list', affiliationVersion: generation, after } }),
    retry: false,
  })
  const result =
    query.data && 'records' in query.data && !query.isFetching && !query.isError
      ? query.data
      : undefined
  const rowKey = (row: NonNullable<typeof result>['records'][number]) =>
    JSON.stringify([
      row.budget.organizationId,
      row.budget.repositoryId,
      row.budget.affiliationVersion,
      row.budget.ownerGeneration,
    ])
  const rows =
    result?.records.filter(
      (row) => !target.repositoryId || row.budget.repositoryId === target.repositoryId,
    ) ?? []
  const selected = rows.find((row) => rowKey(row) === selectedKey)
  const mutation = useMutation({
    mutationFn: (data: BudgetInput) => run({ data }),
    onSuccess: async (value) => {
      if (value.status === 'ok' && 'receipt' in value) {
        await cache.invalidateQueries({ queryKey: budgetQueryScope(subject) })
        await onCommitted?.()
      }
    },
  })
  const historical = action !== 'list'
  function changePage(next?: string) {
    setAfter(next)
    setSelectedKey('')
    mutation.reset()
  }
  return (
    <section className="ui-panel grid min-w-0 gap-3" aria-label={labels[action]}>
      <p className="text-sm text-muted-foreground">
        以實際父層撥配紀錄為準；版本及歸屬世代由系統帶入。
      </p>
      {target.organizationId && (
        <Button
          type="button"
          variant="outline"
          disabled={mutation.isPending}
          onClick={() => {
            setOldParent(!oldParent)
            setGeneration(undefined)
            setStarted(false)
            changePage()
          }}
        >
          {oldParent ? '使用現行組織預算' : '選擇歷史組織預算'}
        </Button>
      )}
      {oldParent && (
        <>
          {root.data && 'records' in root.data && (
            <label className="grid gap-1">
              原組織預算
              <NativeSelect
                value={generation ?? ''}
                onChange={(e) => {
                  setGeneration(e.target.value === '' ? undefined : Number(e.target.value))
                  setStarted(false)
                  changePage()
                }}
              >
                <NativeSelectOption value="">選擇原世代</NativeSelectOption>
                {root.data.records
                  .filter((row) => row.budget.organizationId === target.organizationId)
                  .map(({ budget }) => (
                    <NativeSelectOption
                      key={budget.affiliationVersion}
                      value={budget.affiliationVersion}
                    >
                      世代 {budget.affiliationVersion} · 核定 {budget.capacity} P
                    </NativeSelectOption>
                  ))}
              </NativeSelect>
            </label>
          )}
          {root.data && 'nextCursor' in root.data && root.data.nextCursor && (
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setRootAfter(
                  root.data && 'nextCursor' in root.data
                    ? (root.data.nextCursor ?? undefined)
                    : undefined,
                )
              }
            >
              下一頁歷史組織
            </Button>
          )}
          {root.data && root.data.status !== 'ok' && <p role="alert">{failureText(root.data)}</p>}
          {root.isError && <p role="alert">{failureText(root.error)}</p>}
        </>
      )}
      <Button
        type="button"
        onClick={() => {
          setStarted(true)
          changePage()
          if (started) void query.refetch()
        }}
        disabled={query.isFetching || mutation.isPending || (oldParent && generation === undefined)}
      >
        查詢下層預算
      </Button>
      {query.isFetching && <p role="status">載入下層預算…</p>}
      {query.isError && <p role="alert">{failureText(query.error)}</p>}
      {query.data && query.data.status !== 'ok' && <p role="alert">{failureText(query.data)}</p>}
      {result && !historical && (
        <ul className="resource-list">
          {rows.map((row) => (
            <li className="resource-list-row grid gap-1 text-sm" key={rowKey(row)}>
              <p className="break-all font-medium">
                {row.budget.repositoryId ?? row.budget.organizationId}
              </p>
              <p>
                核定 {row.budget.capacity} P · 下層 {row.budget.allocated} P · 本層直接消耗{' '}
                {row.budget.consumed} P
              </p>
              <p>
                可用 {row.available} P · 原世代 {row.budget.affiliationVersion}/
                {row.budget.ownerGeneration}
              </p>
            </li>
          ))}
        </ul>
      )}
      {result && historical && (
        <label className="grid gap-1">
          原撥配紀錄
          <NativeSelect
            value={selectedKey}
            disabled={mutation.isPending || mutation.isError}
            onChange={(e) => {
              setSelectedKey(e.target.value)
              mutation.reset()
            }}
          >
            <NativeSelectOption value="">選擇原撥配</NativeSelectOption>
            {rows.map((row) => (
              <NativeSelectOption value={rowKey(row)} key={rowKey(row)}>
                {row.budget.repositoryId ?? row.budget.organizationId} ·{' '}
                {row.budget.affiliationVersion}/{row.budget.ownerGeneration} · {row.available} P
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
      )}
      {result && rows.length === 0 && <p>此頁無直接撥配紀錄。</p>}
      {selected && historical && (
        <form
          className="grid gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            const b = selected.budget
            const identity = {
              expectedSubject: subject,
              enterpriseId: b.enterpriseId,
              organizationId: b.organizationId,
              repositoryId: b.repositoryId,
              affiliationVersion: b.affiliationVersion,
              ownerGeneration: b.ownerGeneration,
            }
            const data = v.safeParse(
              contract.input,
              action === 'readHistorical'
                ? { ...identity, action }
                : {
                    ...identity,
                    action,
                    amount: Number(new FormData(e.currentTarget).get('amount')),
                    version: b.version,
                    parentVersion: result?.parentVersion,
                    requestId: crypto.randomUUID(),
                  },
            )
            if (data.success) mutation.mutate(data.output)
          }}
        >
          <p>
            原核定 {selected.budget.capacity} P · 可用 {selected.available} P
          </p>
          {action === 'recover' && (
            <label className="grid gap-1">
              Points 數量
              <Input
                name="amount"
                type="number"
                min={1}
                max={selected.available}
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
              (action === 'recover' && selected.available === 0)
            }
          >
            {labels[action]}
          </Button>
        </form>
      )}
      {mutation.data?.status === 'ok' && 'budget' in mutation.data && (
        <p role="status">
          原核定 {mutation.data.budget.capacity} P · 可用 {mutation.data.available} P · 已消耗{' '}
          {mutation.data.budget.consumed} P
        </p>
      )}
      {mutation.data?.status === 'ok' && 'receipt' in mutation.data && (
        <p role="status">操作已完成 · 回執 {mutation.data.receipt.requestId}</p>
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
      <div className="flex flex-wrap gap-2">
        {started && (
          <Button
            type="button"
            variant="outline"
            disabled={mutation.isPending || mutation.isError}
            onClick={() => void query.refetch()}
          >
            重新讀取清單
          </Button>
        )}
        {after && (
          <Button
            type="button"
            variant="outline"
            disabled={mutation.isPending || mutation.isError}
            onClick={() => changePage()}
          >
            第一頁
          </Button>
        )}
        {result?.nextCursor && (
          <Button
            type="button"
            variant="outline"
            disabled={mutation.isPending || mutation.isError}
            onClick={() => changePage(result.nextCursor ?? undefined)}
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
      {(action === 'list' || action === 'readHistorical' || action === 'recover') && (
        <BudgetList
          key={JSON.stringify([subject, target, action])}
          subject={subject}
          target={target}
          action={action}
          onCommitted={onCommitted}
        />
      )}
      {action && action !== 'list' && action !== 'readHistorical' && action !== 'recover' && (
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
