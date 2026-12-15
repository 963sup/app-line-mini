import { BudgetSummary } from './budget-summary'
import { CheckoutRateForm } from './checkout-rate-form'
import * as m from '@/app/i18n/generated/messages.js'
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
  get setCheckoutRate() {
    return m.checkout_rate()
  },
  get create() {
    return m.label_create_enterprise_budget()
  },
  get read() {
    return m.label_view_budget()
  },
  get list() {
    return m.label_subordinate_budgets()
  },
  get adjust() {
    return m.label_adjust_enterprise_budget()
  },
  get allocate() {
    return m.label_allocate_budget()
  },
  get reclaim() {
    return m.label_reclaim_allocation()
  },
  get readHistorical() {
    return m.label_view_historical_allocations()
  },
  get recover() {
    return m.label_recover_frozen_allocation()
  },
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
  const configuring = action === 'setCheckoutRate'

  const rootOnly = action === 'create' || action === 'adjust'
  const childOnly = action === 'allocate' || action === 'reclaim'
  const validScope =
    (!configuring || (!!target.organizationId && !!target.repositoryId)) &&
    (!rootOnly || !target.organizationId) &&
    (!childOnly || !!target.organizationId)
  const parent = target.repositoryId
    ? { enterpriseId: target.enterpriseId, organizationId: target.organizationId }
    : { enterpriseId: target.enterpriseId }
  const base = { expectedSubject: subject, ...target }
  const current = useQuery({
    queryKey: [...budgetQueryScope(subject), target, configuring],
    queryFn: () => run({ data: { ...base, action: 'read', rateHistory: configuring } }),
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
  if (!validScope) return <p>{configuring ? m.checkout_rate_scope() : m.select_budget_scope()}</p>
  function reread() {
    void current.refetch()
    if (childOnly) void parentQuery.refetch()
  }
  const result = current.isFetching || current.isError ? undefined : current.data
  function submit(input: unknown) {
    const parsed = v.safeParse(contract.input, input)
    setInputError(!parsed.success)
    if (parsed.success) mutation.mutate(parsed.output)
  }
  return (
    <section aria-label={labels[action]} className="ui-panel grid min-w-0 gap-3">
      {result && 'budget' in result && (
        <BudgetSummary result={result} showRate={!!target.repositoryId} showHistory={configuring} />
      )}
      {current.data && current.data.status !== 'ok' && (
        <p role="status">
          {current.data.status === 'not-found' ? m.no_budget_scope() : failureText(current.data)}
        </p>
      )}
      {
        <Button
          variant="outline"
          type="button"
          onClick={reread}
          disabled={current.isFetching || mutation.isPending}
        >
          {m.reload_budget()}
        </Button>
      }
      {parentBudget && childOnly && (
        <p>
          {m.parent_capacity_version({
            amount:
              parentQuery.data && 'available' in parentQuery.data
                ? parentQuery.data.available
                : '—',
            version: parentBudget.version,
          })}
        </p>
      )}
      {configuring
        ? budget && (
            <CheckoutRateForm
              key={budget.version}
              disabled={
                mutation.isPending || mutation.isError || current.isFetching || current.isError
              }
              onSave={(rate) =>
                submit({
                  ...base,
                  action,
                  rate,
                  version: budget.version,
                  affiliationVersion: budget.affiliationVersion,
                  ownerGeneration: budget.ownerGeneration,
                  requestId: crypto.randomUUID(),
                })
              }
            />
          )
        : action !== 'read' && (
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
                submit(input)
              }}
            >
              {action === 'create' && (
                <p className="text-sm text-muted-foreground">{m.enterprise_budget_required()}</p>
              )}
              <label className="grid gap-1">
                {m.points_amount()}
                <Input
                  name="amount"
                  type="number"
                  min={1}
                  max={Number.MAX_SAFE_INTEGER}
                  step={1}
                  required
                />
              </label>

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
      {inputError && <p role="alert">{m.verify_scope_integer_version()}</p>}
      {mutation.variables && 'requestId' in mutation.variables && (
        <p className="text-xs break-all">
          {m.operation_identifier()} {mutation.variables.requestId}
        </p>
      )}
      {mutation.isError && (
        <>
          <p role="alert">{m.budget_retry_intent({ error: failureText(mutation.error) })}</p>
          {mutation.variables && (
            <Button variant="outline" onClick={() => mutation.mutate(mutation.variables!)}>
              {m.replay_operation()}
            </Button>
          )}
        </>
      )}
      {mutation.data?.status === 'ok' && 'receipt' in mutation.data && (
        <p role="status">
          {m.operation_completed_receipt()} {mutation.data.receipt.requestId}
        </p>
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
      <p className="text-sm text-muted-foreground">{m.parent_allocation_source()}</p>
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
          {oldParent ? m.use_current_org_budget() : m.select_historical_org_budget()}
        </Button>
      )}
      {oldParent && (
        <>
          {root.data && 'records' in root.data && (
            <label className="grid gap-1">
              {m.original_org_budget()}
              <NativeSelect
                value={generation ?? ''}
                onChange={(e) => {
                  setGeneration(e.target.value === '' ? undefined : Number(e.target.value))
                  setStarted(false)
                  changePage()
                }}
              >
                <NativeSelectOption value="">{m.select_original_generation()}</NativeSelectOption>
                {root.data.records
                  .filter((row) => row.budget.organizationId === target.organizationId)
                  .map(({ budget }) => (
                    <NativeSelectOption
                      key={budget.affiliationVersion}
                      value={budget.affiliationVersion}
                    >
                      {m.budget_generation_capacity({
                        generation: budget.affiliationVersion,
                        capacity: budget.capacity,
                      })}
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
              {m.next_historical_orgs_page()}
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
        {m.query_child_budgets()}
      </Button>
      {query.isFetching && <p role="status">{m.loading_child_budgets()}</p>}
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
                {m.budget_capacity_summary({
                  capacity: row.budget.capacity,
                  allocated: row.budget.allocated,
                  consumed: row.budget.consumed,
                })}
              </p>
              <p>
                {m.budget_available_generation({
                  available: row.available,
                  affiliation: row.budget.affiliationVersion,
                  owner: row.budget.ownerGeneration,
                })}
              </p>
            </li>
          ))}
        </ul>
      )}
      {result && historical && (
        <label className="grid gap-1">
          {m.original_allocation_record()}
          <NativeSelect
            value={selectedKey}
            disabled={mutation.isPending || mutation.isError}
            onChange={(e) => {
              setSelectedKey(e.target.value)
              mutation.reset()
            }}
          >
            <NativeSelectOption value="">{m.select_original_allocation()}</NativeSelectOption>
            {rows.map((row) => (
              <NativeSelectOption value={rowKey(row)} key={rowKey(row)}>
                {row.budget.repositoryId ?? row.budget.organizationId} ·{' '}
                {row.budget.affiliationVersion}/{row.budget.ownerGeneration} · {row.available} P
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
      )}
      {result && rows.length === 0 && <p>{m.no_direct_allocations()}</p>}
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
            {m.original_capacity_available({
              capacity: selected.budget.capacity,
              available: selected.available,
            })}
          </p>
          {action === 'recover' && (
            <label className="grid gap-1">
              {m.points_amount()}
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
          {m.original_capacity_result({
            capacity: mutation.data.budget.capacity,
            available: mutation.data.available,
            consumed: mutation.data.budget.consumed,
          })}
        </p>
      )}
      {mutation.data?.status === 'ok' && 'receipt' in mutation.data && (
        <p role="status">
          {m.operation_completed_receipt()} {mutation.data.receipt.requestId}
        </p>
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
      <div className="flex flex-wrap gap-2">
        {started && (
          <Button
            type="button"
            variant="outline"
            disabled={mutation.isPending || mutation.isError}
            onClick={() => void query.refetch()}
          >
            {m.reload_list()}
          </Button>
        )}
        {after && (
          <Button
            type="button"
            variant="outline"
            disabled={mutation.isPending || mutation.isError}
            onClick={() => changePage()}
          >
            {m.first_page()}
          </Button>
        )}
        {result?.nextCursor && (
          <Button
            type="button"
            variant="outline"
            disabled={mutation.isPending || mutation.isError}
            onClick={() => changePage(result.nextCursor ?? undefined)}
          >
            {m.next_page()}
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
    <section className="grid min-w-0 gap-3" aria-label={m.budget_operations()}>
      <div role="group" aria-label={m.budget_named_operations()} className="flex flex-wrap gap-2">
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
