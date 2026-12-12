import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { failureText } from '@/app/feedback/failure-text'
import type { PointsInput } from '../../../contexts/points/contracts/operations/points/points.contract'
import { pointsScope } from './query-keys'
import { run } from '../../../routes/functions/points/points/points.functions'

/** The ledger is keyed by actor and organization; shared list rows present confirmed balances. */
export function PointsLedger({
  subject,
  organizationId,
  operation,
}: {
  subject: string
  organizationId: string
  operation?: PointsInput['action']
}) {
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
  const scope = { expectedSubject: subject, organizationId }
  const key = [...pointsScope(subject), organizationId] as const
  const query = useQuery({
    queryKey: [...key, userId, cursor ?? null],
    queryFn: async () => {
      const result = await run({
        data: { ...scope, action: 'read', userId, beforeVersion: cursor },
      })
      if (result.status !== 'ok' || !('account' in result)) throw result
      return result
    },
  })
  const mutation = useMutation({
    mutationFn: async (data: Exclude<PointsInput, { action: 'read' }>) => {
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
  if (query.isPending || query.isFetching) return <p role="status">載入積分…</p>
  if (!current)
    return (
      <p role="alert">
        {failureText(query.error)} <Button onClick={() => void query.refetch()}>重試</Button>
      </p>
    )
  return (
    <section className="grid min-w-0 gap-4">
      {current.canManage && (
        <label className="grid gap-1">
          積分持有者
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
            {current.members.map((member) => (
              <NativeSelectOption key={member} value={member}>
                {member === subject ? '本人' : member}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
      )}
      {!current.program ? (
        <div className="grid gap-2 ui-panel">
          <p>此組織尚未啟用積分計畫。</p>
          {current.canManage && (!operation || operation === 'create') && (
            <form
              className="grid gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                mutation.mutate({ ...scope, action: 'create', name: name.trim() })
              }}
            >
              <label>
                計畫名稱
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  maxLength={120}
                  disabled={mutation.isPending}
                />
              </label>
              <Button type="submit" disabled={mutation.isPending || !name.trim()}>
                建立積分計畫
              </Button>
            </form>
          )}
        </div>
      ) : (
        <>
          <div className="ui-panel-spacious">
            <p className="text-muted-foreground">{current.program.name} · 可用積分</p>
            <p className="text-3xl font-semibold tabular-nums">
              {current.account.balance.toLocaleString()}
            </p>
          </div>
          {current.canManage &&
            (!operation ||
              operation === 'grant' ||
              operation === 'deduct' ||
              (operation === 'reverse' && original)) && (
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
                      action,
                      userId,
                      requestId,
                      amount: Number(amount),
                      reason: reason.trim(),
                    })
                }}
              >
                {original ? (
                  <p>沖銷交易：{original.slice(0, 12)}</p>
                ) : (
                  <>
                    {!operation && (
                      <label className="grid gap-1">
                        操作
                        <NativeSelect
                          className="w-full max-w-full"
                          value={action}
                          disabled={mutation.isPending}
                          onChange={(e) => {
                            setAction(e.target.value === 'deduct' ? 'deduct' : 'grant')
                            changed()
                          }}
                        >
                          <NativeSelectOption value="grant">發放</NativeSelectOption>
                          <NativeSelectOption value="deduct">扣除</NativeSelectOption>
                        </NativeSelect>
                      </label>
                    )}
                    <label>
                      點數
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
                  原因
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
                  {original ? '確認沖銷' : '提交積分異動'}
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
                    取消沖銷
                  </Button>
                )}
              </form>
            )}
          <h2 className="font-semibold">交易紀錄</h2>
          {current.transactions.length === 0 && <p>尚無交易</p>}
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
                  {new Date(entry.occurredAt).toLocaleString()} · 餘額 {entry.balanceAfter} · #
                  {entry.version}
                </p>
                {entry.reversalOf && (
                  <p className="text-sm">沖銷 {entry.reversalOf.slice(0, 12)}</p>
                )}
                {current.canManage &&
                  (!operation || operation === 'reverse') &&
                  entry.type !== 'reverse' &&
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
                      沖銷
                    </Button>
                  )}
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            {cursor !== undefined && (
              <Button variant="outline" onClick={() => setCursor(undefined)}>
                最新交易
              </Button>
            )}
            {current.nextCursor !== null && (
              <Button variant="outline" onClick={() => setCursor(current.nextCursor ?? undefined)}>
                較早交易
              </Button>
            )}
          </div>
        </>
      )}
      {mutation.isError && <p role="alert">{failureText(mutation.error)}</p>}
      {mutation.isSuccess && <p role="status">操作成功</p>}
    </section>
  )
}
