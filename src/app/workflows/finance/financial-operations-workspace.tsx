import * as m from '@/app/i18n/generated/messages.js'
import { lazy, Suspense, useId, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import type { AccountDirectoryEntry } from '../../../contexts/account/contracts/client'
import type { FinancialTarget } from '../../features/finance/budget'
import { budgetQueryScope } from '../../features/finance/query-keys'
import { pointsScope } from '../../features/points/query-keys'

const RepositoryOperationScope = lazy(async () => ({
  default: (await import('../repository')).RepositoryOperationScope,
}))
const BudgetOperations = lazy(async () => ({
  default: (await import('../../features/finance/budget')).BudgetOperations,
}))
const DisbursementOperations = lazy(async () => ({
  default: (await import('../../features/finance/disbursement')).DisbursementOperations,
}))
const PersonalFinancialHistory = lazy(async () => ({
  default: (await import('../../features/finance/disbursement')).PersonalFinancialHistory,
}))
const EvidencePicker = lazy(async () => ({
  default: (await import('../../features/content/file')).RepositoryEvidencePicker,
}))
export type FinancialMode =
  | 'budget'
  | 'allocation'
  | 'history'
  | 'request'
  | 'review'
  | 'review-and-reward'
  | 'reward'
  | 'ledger'
  | 'reconcile'
  | 'all-budget'

/** Scope selection does not grant authority. No finance query runs until an explicit scope and operation are chosen. */
export function FinancialOperationsWorkspace({
  subject,
  accounts,
  defaultAccount,
  mode,
}: {
  subject: string
  accounts: readonly AccountDirectoryEntry[]
  defaultAccount?: string
  mode: FinancialMode
}) {
  const initial = accounts.find((account) => account.id === defaultAccount)
  const [enterpriseId, setEnterprise] = useState(
    initial?.kind === 'Enterprise' ? initial.id : (initial?.enterpriseId ?? ''),
  )
  const [organizationId, setOrganization] = useState(
    initial?.kind === 'Organization' ? initial.id : '',
  )
  const [repositoryId, setRepository] = useState('')
  const [pickRepo, setPickRepo] = useState(false)
  const [ledgerView, setLedgerView] = useState<'budget' | 'records'>()
  const [target, setTarget] = useState<FinancialTarget>()
  const cache = useQueryClient()
  const optionId = useId()
  const organization = accounts.find(
    (account) => account.id === organizationId && account.kind === 'Organization',
  )
  function changeScope() {
    setTarget(undefined)
    setLedgerView(undefined)
    setPickRepo(false)
  }
  const refresh = async () => {
    await cache.invalidateQueries({ queryKey: pointsScope(subject) })
    await cache.invalidateQueries({ queryKey: budgetQueryScope(subject) })
  }
  const budgetActions =
    mode === 'budget'
      ? (['create', 'read', 'adjust'] as const)
      : mode === 'allocation'
        ? (['read', 'list', 'allocate', 'reclaim', 'readHistorical', 'recover'] as const)
        : mode === 'all-budget'
          ? ([
              'create',
              'read',
              'adjust',
              'list',
              'allocate',
              'reclaim',
              'readHistorical',
              'recover',
            ] as const)
          : mode === 'ledger' && ledgerView === 'budget'
            ? (['read', 'list'] as const)
            : []
  const requestActions =
    mode === 'request'
      ? (['submit', 'read', 'list', 'withdraw'] as const)
      : mode === 'review'
        ? (['list', 'approve', 'reject'] as const)
        : mode === 'review-and-reward'
          ? (['list', 'approve', 'reject', 'recipients', 'grant'] as const)
          : mode === 'reward'
            ? (['recipients', 'grant', 'read', 'reverse'] as const)
            : mode === 'ledger' && ledgerView === 'records'
              ? (['list', 'read'] as const)
              : mode === 'reconcile'
                ? (['list', 'reconcile', 'reverse'] as const)
                : []
  if (mode === 'history')
    return (
      <Suspense fallback={<p role="status">{m.loading_personal_history()}</p>}>
        <PersonalFinancialHistory subject={subject} />
      </Suspense>
    )
  return (
    <section className="ui-panel grid min-w-0 gap-3" aria-label={m.points_finance_scope()}>
      <h2>{m.points_finance_operations()}</h2>
      <p className="text-sm text-muted-foreground">{m.budget_capacity_not_balance()}</p>
      <label className="grid gap-1">
        {m.work_account()}
        <NativeSelect
          value={
            organization?.id ?? (accounts.some((a) => a.id === enterpriseId) ? enterpriseId : '')
          }
          onChange={(event) => {
            const account = accounts.find((a) => a.id === event.target.value)
            setEnterprise(
              account?.kind === 'Enterprise' ? account.id : (account?.enterpriseId ?? ''),
            )
            setOrganization(account?.kind === 'Organization' ? account.id : '')
            setRepository('')
            changeScope()
          }}
        >
          <NativeSelectOption value="">{m.select_work_account()}</NativeSelectOption>
          {accounts
            .filter((a) => a.kind === 'Enterprise' || a.kind === 'Organization')
            .map((a) => (
              <NativeSelectOption key={a.id} value={a.id}>
                {a.name}
              </NativeSelectOption>
            ))}
        </NativeSelect>
      </label>
      <form
        className="grid gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          setTarget({
            enterpriseId: enterpriseId.trim(),
            ...(organizationId.trim() && { organizationId: organizationId.trim() }),
            ...(repositoryId.trim() && { repositoryId: repositoryId.trim() }),
          })
          setPickRepo(false)
        }}
      >
        <label className="grid gap-1">
          {m.enterprise_id()}
          <Input
            value={enterpriseId}
            required
            onChange={(e) => {
              setEnterprise(e.target.value)
              changeScope()
            }}
          />
        </label>
        <label className="grid gap-1">
          {m.organization_budget_id()}
          <Input
            list={optionId}
            value={organizationId}
            onChange={(e) => {
              setOrganization(e.target.value)
              setRepository('')
              changeScope()
            }}
          />
        </label>
        <datalist id={optionId}>
          {accounts
            .filter((a) => a.kind === 'Organization' && a.enterpriseId === enterpriseId)
            .map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
        </datalist>
        <label className="grid gap-1">
          {m.repository_budget_id()}
          <Input
            value={repositoryId}
            onChange={(e) => {
              setRepository(e.target.value)
              changeScope()
            }}
            disabled={!organizationId}
          />
        </label>
        {organization && (
          <Button type="button" variant="outline" onClick={() => setPickRepo(!pickRepo)}>
            {pickRepo ? m.collapse_repository_selection() : m.select_repository()}
          </Button>
        )}
        <Button
          type="submit"
          disabled={!enterpriseId.trim() || (!!repositoryId && !organizationId)}
        >
          {m.use_finance_scope()}
        </Button>
      </form>
      {pickRepo && organization && (
        <Suspense fallback={<p role="status">{m.loading_repository_selection()}</p>}>
          <RepositoryOperationScope
            subject={subject}
            owners={[{ id: organization.id, name: organization.name }]}
            defaultOwner={organization.id}
            render={(selected) => (
              <Button
                type="button"
                onClick={() => {
                  setRepository(selected.repositoryId)
                  changeScope()
                }}
              >
                {m.use_repository()}
              </Button>
            )}
          />
        </Suspense>
      )}
      {target && mode === 'ledger' && (
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => setLedgerView('budget')}>
            {m.budget_observations()}
          </Button>
          <Button type="button" variant="outline" onClick={() => setLedgerView('records')}>
            {m.financial_record_observation()}
          </Button>
        </div>
      )}
      {target && (
        <Suspense
          fallback={<p role="status">{m.loading_finance_operations()}</p>}
          key={JSON.stringify([subject, target, mode])}
        >
          {budgetActions.length > 0 && (
            <BudgetOperations
              subject={subject}
              target={target}
              actions={budgetActions}
              onCommitted={refresh}
            />
          )}
          {requestActions.length > 0 && (
            <DisbursementOperations
              subject={subject}
              target={target}
              actions={requestActions}
              onCommitted={refresh}
              evidencePicker={
                target.repositoryId && target.organizationId ? (
                  <Suspense fallback={<p>{m.loading_pinned_evidence()}</p>}>
                    <EvidencePicker
                      scope={{
                        subject,
                        repositoryId: target.repositoryId,
                      }}
                    />
                  </Suspense>
                ) : undefined
              }
            />
          )}
        </Suspense>
      )}
    </section>
  )
}
