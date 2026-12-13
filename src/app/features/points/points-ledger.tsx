import { formatDateTime, formatNumber } from '@/app/i18n/formatting'
import * as m from '@/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { failureText } from '@/app/feedback/failure-text'
import type { PointsInput } from '../../../contexts/points/contracts/operations/points/points.contract'
import { pointsScope } from './query-keys'
import { run } from '../../../routes/functions/points/points/points.functions'

/** Account identity uses the issuer; the selected source is a distinct authorization and query scope. */
export function PointsLedger({
  subject,
  enterpriseId,
  organizationId,
  personal = false,
  organizationNames = {},
  operation,
}: {
  subject: string
  enterpriseId?: string
  organizationId?: string
  personal?: boolean
  organizationNames?: Readonly<Record<string, string>>
  operation?: PointsInput['action']
}) {
  const [source, setSource] = useState(organizationId)
  const [userId, setUserId] = useState(subject)
  const [cursor, setCursor] = useState<number>()
  const [name, setName] = useState('Points')
  const [action, setAction] = useState<'grant' | 'deduct'>(
    operation === 'deduct' ? 'deduct' : 'grant',
  )
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [original, setOriginal] = useState<string>()
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())
  const queryClient = useQueryClient()
  const scope = { expectedSubject: subject, enterpriseId, organizationId: source }
  const key = [...pointsScope(subject), enterpriseId ?? organizationId] as const
  const query = useQuery({
    queryKey: [...key, source ?? null, userId, cursor ?? null],
    queryFn: async () => {
      const result = await run({
        data: { ...scope, action: 'read', userId, beforeVersion: cursor },
      })
      if (result.status !== 'ok' || !('account' in result)) throw result
      return result
    },
  })
  const mutation = useMutation({
    mutationFn: async (data: Exclude<PointsInput, { action: 'read' | 'list' }>) => {
      const result = await run({ data })
      if (result.status !== 'ok') throw result
      return result
    },
    onSuccess: async () => {
      setRequestId(crypto.randomUUID())
      setAmount('')
      setReason('')
      setOriginal(undefined)
      setCursor(undefined)
      await queryClient.invalidateQueries({ queryKey: key })
    },
  })
  // Changing an intent starts a new receipt; retrying unchanged input reuses its key.
  function changed() {
    setRequestId(crypto.randomUUID())
    mutation.reset()
  }
  const current = query.isError || query.isFetching ? undefined : query.data
  if (query.isPending || query.isFetching) return <p role="status">{m.loading_points()}</p>
  if (!current)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {m.retry()}
        </Button>
        {userId !== subject && (
          <Button
            onClick={() => {
              setUserId(subject)
              setCursor(undefined)
              setOriginal(undefined)
              changed()
            }}
          >
            {m.back_my_accounts()}
          </Button>
        )}
      </p>
    )
  const manage = !personal && current.canManage
  const grant =
    !personal &&
    !current.budgetGoverned &&
    current.canGrant &&
    (current.members.includes(userId) || (!source && manage))
  const mayAdjust = grant || (manage && current.members.includes(userId))
  const allowedAction = manage ? (current.budgetGoverned ? 'deduct' : action) : 'grant'
  return (
    <section className="grid min-w-0 gap-4">
      {current.budgetGoverned && <p role="status">{m.points_finance_budget_required()}</p>}
      {current.legacy && <p role="status">{m.historical_org_ledger()}</p>}
      {manage && enterpriseId && !organizationId && (!operation || operation !== 'create') && (
        <label className="grid gap-1">
          {m.award_source()}
          <NativeSelect
            value={source ?? ''}
            disabled={mutation.isPending}
            onChange={(e) => {
              setSource(e.target.value || undefined)
              setUserId(subject)
              setCursor(undefined)
              setOriginal(undefined)
              setAction(operation === 'deduct' ? 'deduct' : 'grant')
              setAmount('')
              setReason('')
              changed()
            }}
          >
            <NativeSelectOption value="">{m.enterprise_direct_award()}</NativeSelectOption>
            {current.organizations.map((id) => (
              <NativeSelectOption key={id} value={id}>
                {organizationNames[id] ?? id}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
      )}
      {source &&
        enterpriseId &&
        current.delegation &&
        current.program &&
        (!operation || operation === 'authorize') && (
          <div className="ui-panel grid gap-2">
            <p>
              {m.organization_award_grant()}
              {current.delegation.enabled ? m.enabled() : m.disabled()}
            </p>
            {manage && (
              <Button
                type="button"
                disabled={mutation.isPending}
                onClick={() =>
                  mutation.mutate({
                    expectedSubject: subject,
                    enterpriseId,
                    organizationId: source,
                    action: 'authorize',
                    enabled: !current.delegation!.enabled,
                    expectedVersion: current.delegation!.version,
                  })
                }
              >
                {current.delegation.enabled ? m.revoke_award_grant() : m.enable_award_grant()}
              </Button>
            )}
          </div>
        )}
      {!personal && current.members.length > 0 && (
        <label className="grid gap-1">
          {m.points_holder()}
          <NativeSelect
            className="w-full max-w-full"
            value={userId}
            disabled={mutation.isPending}
            onChange={(e) => {
              setUserId(e.target.value)
              setCursor(undefined)
              setOriginal(undefined)
              setReason('')
              setAmount('')
              changed()
            }}
          >
            {[...new Set([subject, ...current.members])].map((member) => (
              <NativeSelectOption key={member} value={member}>
                {member === subject ? m.self() : member}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
      )}
      {!current.program ? (
        <div className="grid gap-2 ui-panel">
          <p>
            {current.legacy ? m.no_historical_points_plan() : m.enterprise_points_not_enabled()}
          </p>
          {manage && !source && (!operation || operation === 'create') && (
            <form
              className="grid gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                mutation.mutate({ ...scope, action: 'create', name: name.trim() })
              }}
            >
              <label>
                {m.plan_name()}
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  maxLength={120}
                  disabled={mutation.isPending}
                />
              </label>
              <Button type="submit" disabled={mutation.isPending || !name.trim()}>
                {m.create_points_plan()}
              </Button>
            </form>
          )}
        </div>
      ) : (
        <>
          {current.account ? (
            <div className="ui-panel-spacious">
              <p className="text-muted-foreground">
                {m.available_points_named({ name: current.program.name })}
              </p>
              <p className="text-3xl font-semibold tabular-nums">
                {formatNumber(current.account.balance)}
              </p>
            </div>
          ) : (
            <p>{m.organization_award_only()}</p>
          )}
          {mayAdjust &&
            (!operation ||
              (operation === 'grant' && !current.budgetGoverned) ||
              (operation === 'deduct' && manage) ||
              (operation === 'reverse' && manage && original)) && (
              <form
                className="grid gap-2 ui-panel"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (original)
                    mutation.mutate({
                      ...scope,
                      action: 'reverse',
                      userId,
                      transactionId: original,
                      reason: reason.trim(),
                    })
                  else
                    mutation.mutate({
                      ...scope,
                      action: allowedAction,
                      userId,
                      requestId,
                      amount: Number(amount),
                      reason: reason.trim(),
                    })
                }}
              >
                {original ? (
                  <p>
                    {m.reversal_transaction_label()}
                    {original.slice(0, 12)}
                  </p>
                ) : (
                  <>
                    {!operation && manage && !current.budgetGoverned && (
                      <label className="grid gap-1">
                        {m.operation()}
                        <NativeSelect
                          className="w-full max-w-full"
                          value={action}
                          disabled={mutation.isPending}
                          onChange={(e) => {
                            setAction(e.target.value === 'deduct' ? 'deduct' : 'grant')
                            changed()
                          }}
                        >
                          <NativeSelectOption value="grant">{m.award()}</NativeSelectOption>
                          <NativeSelectOption value="deduct">{m.deduct()}</NativeSelectOption>
                        </NativeSelect>
                      </label>
                    )}
                    <label>
                      {m.points_units()}
                      <Input
                        type="number"
                        min={1}
                        step={1}
                        required
                        value={amount}
                        disabled={mutation.isPending}
                        onChange={(e) => {
                          setAmount(e.target.value)
                          changed()
                        }}
                      />
                    </label>
                  </>
                )}
                <label>
                  {m.reason()}
                  <Input
                    required
                    maxLength={512}
                    value={reason}
                    disabled={mutation.isPending}
                    onChange={(e) => {
                      setReason(e.target.value)
                      changed()
                    }}
                  />
                </label>
                <Button
                  type="submit"
                  disabled={
                    mutation.isPending ||
                    !reason.trim() ||
                    (!original && (!Number.isSafeInteger(Number(amount)) || Number(amount) <= 0))
                  }
                >
                  {original ? m.confirm_reversal() : m.submit_points_change()}
                </Button>
                {original && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={mutation.isPending}
                    onClick={() => {
                      setOriginal(undefined)
                      changed()
                    }}
                  >
                    {m.cancel_reversal()}
                  </Button>
                )}
              </form>
            )}
          {current.account && <h2 className="font-semibold">{m.transactions()}</h2>}
          {current.account && current.transactions.length === 0 && <p>{m.no_transactions()}</p>}
          <ul className="resource-list">
            {current.transactions.map((entry) => (
              <li key={entry.id} className="grid gap-1 resource-list-row">
                <div className="flex justify-between gap-2">
                  <span className="wrap-anywhere">{entry.reason}</span>
                  <span className="tabular-nums">
                    {entry.delta > 0 ? '+' : ''}
                    {entry.delta}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {'sourceOrganizationId' in entry && entry.sourceOrganizationId
                    ? (organizationNames[entry.sourceOrganizationId] ??
                        entry.sourceOrganizationId) + ' · '
                    : ''}
                  {m.points_transaction_details({
                    date: formatDateTime(entry.occurredAt),
                    balance: entry.balanceAfter,
                    version: entry.version,
                  })}
                </p>
                {entry.financeIntentId && (
                  <p className="text-sm break-all">
                    {m.finance_intent()} {entry.financeIntentId}
                  </p>
                )}
                {entry.reversalOf && (
                  <p className="text-sm">
                    {m.reverse()} {entry.reversalOf.slice(0, 12)}
                  </p>
                )}
                {manage &&
                  (!operation || operation === 'reverse') &&
                  entry.type !== 'reverse' &&
                  !entry.financeIntentId &&
                  !current.transactions.some((other) => other.reversalOf === entry.id) && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={mutation.isPending}
                      onClick={() => {
                        setOriginal(entry.id)
                        setReason('')
                        changed()
                      }}
                    >
                      {m.reverse()}
                    </Button>
                  )}
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            {cursor !== undefined && (
              <Button variant="outline" onClick={() => setCursor(undefined)}>
                {m.latest_transactions()}
              </Button>
            )}
            {current.nextCursor !== null && (
              <Button variant="outline" onClick={() => setCursor(current.nextCursor ?? undefined)}>
                {m.older_transactions()}
              </Button>
            )}
          </div>
        </>
      )}
      {mutation.isError && <p role="alert">{failureText(mutation.error)}</p>}
      {mutation.isSuccess && (
        <p role="status">
          {m.operation_success()}
          {'receipt' in mutation.data
            ? ' · +' + mutation.data.receipt.delta + ' P · ' + mutation.data.receipt.id.slice(0, 12)
            : ''}
        </p>
      )}
    </section>
  )
}
