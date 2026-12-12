import { failureText } from '@/app/feedback/failure-text'
import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import { run as read } from '../../../../routes/functions/contract/contract/read-contracts.functions'
import { run as write } from '../../../../routes/functions/contract/contract/write-contract.functions'

import type { ContractIssueTrace } from '@/contexts/contract/contracts/client.ts'
import { contractKeys } from '../query-keys'

type Scope = { ownerId: string; repositoryId: string; subject: string }

function formatContractPrice(priceMinor: number, currency: string) {
  const format = new Intl.NumberFormat('zh-TW', {
    style: 'currency',
    currency,
    currencyDisplay: 'code',
  })
  const digits = format.resolvedOptions().maximumFractionDigits ?? 2
  return format.format(priceMinor / 10 ** digits)
}

export const registrationFields = [
  ['title', '合約名稱'],
  ['partyA', '當事人一'],
  ['partyB', '當事人二'],
  ['terms', '生效條款'],
] as const
/** Shared form labels and required-state metadata for manual and recognized items. */
export const itemFields = [
  ['name', '履約標的', true],
  ['quantity', '數量', true],
  ['unit', '單位', true],
  ['priceMinor', '總價（最小貨幣單位）', true],
  ['currency', '貨幣代碼', true],
  ['delivery', '交付條件', false],
  ['acceptance', '驗收條件', false],
] as const

export function RepositoryContracts({
  scope,
  contractId,
  evidencePicker,
  renderContract,
  renderEvidence,
  renderItemTraces,
}: {
  scope: Scope
  contractId?: string
  renderItemTraces?: (item: {
    contractId: string
    itemId: string
    traces: ContractIssueTrace[]
  }) => ReactNode
  evidencePicker?: ReactNode
  renderContract?: (id: string, title: string) => ReactNode
  renderEvidence?: (ref: { fileId: string; revisionId: string }) => ReactNode
}) {
  const [itemRows, setItemRows] = useState<string[]>(['first'])
  const cache = useQueryClient()
  const keys = contractKeys.scope(scope.subject, scope.repositoryId)
  const intent = useRef<{ key: string; id: string } | undefined>(undefined)
  const query = useQuery({
    queryKey: contractKeys.detail(scope.subject, scope.repositoryId, contractId),
    queryFn: async ({ signal }) => {
      const result = await read({ data: { ...scope, contractId }, signal })
      if (result.status === 'not-found') return null
      if (result.status !== 'ok') throw result
      return result
    },
  })
  const submit = useMutation({
    mutationFn: async (data: {
      fields: Record<string, FormDataEntryValue | number>
      items: Record<string, string>[]
    }) => {
      const key = JSON.stringify(data)
      if (intent.current?.key !== key) intent.current = { key, id: crypto.randomUUID() }
      const result = await write({
        data: {
          ...data.fields,
          items: data.items,
          repositoryId: scope.repositoryId,
          requestId: intent.current.id,
        },
      })
      if (result.status !== 'ok') throw result
    },
    onSuccess: () => {
      intent.current = undefined
      return cache.invalidateQueries({ queryKey: keys })
    },
  })
  function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const items = itemRows.map((row) =>
      Object.fromEntries(
        itemFields.map(([name]) => {
          const key = row + '.' + name
          const value = String(data.get(key) ?? '')
          data.delete(key)
          return [name, value]
        }),
      ),
    )
    submit.mutate(
      { fields: Object.fromEntries(data), items },
      {
        onSuccess: () => {
          setItemRows(['first'])
          form.reset()
          const panel = form.closest('details')
          if (panel) panel.open = false
        },
      },
    )
  }
  if (query.isPending) return <p role="status">載入合約…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          重試
        </Button>
      </p>
    )
  if (!query.data) return <p role="status">找不到可存取的合約。</p>
  if (query.data.contracts)
    return (
      <section className="grid gap-4">
        <h2 className="text-lg font-semibold">Contracts</h2>
        {evidencePicker && (
          <details>
            <summary className="w-fit cursor-pointer py-1 hover:underline text-sm font-medium">
              New contract
            </summary>
            <form onSubmit={register} className="grid max-w-xl gap-3">
              <fieldset disabled={submit.isPending} className="grid gap-2">
                <legend>登錄已生效合約</legend>
                {registrationFields.map(([name, label]) => (
                  <label className="grid gap-1" key={name}>
                    {label}
                    <Input required name={name} maxLength={512} />
                  </label>
                ))}
                {itemRows.map((row, index) => (
                  <fieldset className="grid gap-2" key={row}>
                    <legend>履約標的 {index + 1}</legend>
                    {itemFields.map(([name, label, required]) => (
                      <label key={name}>
                        {label}
                        <Input
                          required={required}
                          name={row + '.' + name}
                          maxLength={512}
                          placeholder={required ? undefined : '未記載可留空'}
                        />
                      </label>
                    ))}
                    {itemRows.length > 1 && (
                      <Button
                        size="sm"
                        variant="outline"
                        type="button"
                        onClick={() => setItemRows((rows) => rows.filter((key) => key !== row))}
                      >
                        移除此標的
                      </Button>
                    )}
                  </fieldset>
                ))}
                <Button
                  size="sm"
                  variant="outline"
                  type="button"
                  onClick={() => setItemRows((rows) => [...rows, crypto.randomUUID()])}
                >
                  新增履約標的
                </Button>
                {evidencePicker}
                <Button size="sm" variant="default" type="submit">
                  登錄合約
                </Button>
              </fieldset>
              {submit.isError && (
                <p role="alert">
                  {failureText(submit.error)}
                  {failureText(submit.error) === 'invalid-evidence' &&
                    ' 請選擇同一 Repository 的有效證據版本。'}
                  {failureText(submit.error) === 'invalid' && ' 請確認兩位當事人與條款。'}
                </p>
              )}
            </form>
          </details>
        )}
        {query.data.contracts.length ? (
          <ul>
            {query.data.contracts.map((contract) => (
              <li key={contract.id}>{renderContract?.(contract.id, contract.title)}</li>
            ))}
          </ul>
        ) : (
          <p>尚無合約。</p>
        )}
      </section>
    )
  const traces = query.data.traces ?? []
  const latest = query.data.history?.[0]?.version
  return (
    <section className="grid gap-4">
      {evidencePicker && contractId && latest !== undefined && (
        <details>
          <summary className="cursor-pointer">追加履約標的</summary>
          <form
            className="grid gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              const form = event.currentTarget
              const data = new FormData(form)
              const item = Object.fromEntries(
                itemFields.map(([name]) => {
                  const value = String(data.get(name) ?? '')
                  data.delete(name)
                  return [name, value]
                }),
              )
              submit.mutate(
                {
                  fields: { ...Object.fromEntries(data), contractId, expectedVersion: latest },
                  items: [item],
                },
                { onSuccess: () => form.reset() },
              )
            }}
          >
            <fieldset className="grid gap-2" disabled={submit.isPending}>
              {itemFields.map(([name, label, required]) => (
                <label key={name}>
                  {label}
                  <Input
                    name={name}
                    required={required}
                    maxLength={512}
                    placeholder={required ? undefined : '未記載可留空'}
                  />
                </label>
              ))}
              {evidencePicker}
              <Button size="sm" variant="default" type="submit">
                確認追加履約標的
              </Button>
            </fieldset>
            {submit.isError && <p role="alert">{failureText(submit.error)}</p>}
          </form>
        </details>
      )}
      {query.data.history?.map(({ version, baseline }) => (
        <article key={version} className="grid gap-2">
          <h2 className="text-lg font-semibold">{baseline.title}</h2>
          <p>
            生效基準 {version} · {baseline.parties.join('／')}
          </p>
          <p className="whitespace-pre-wrap">{baseline.terms}</p>
          <h3 className="font-semibold">履約標的</h3>
          <ul className="grid max-w-3xl gap-3">
            {baseline.items.map((item) => (
              <li key={item.id} className="grid min-w-0 gap-2 border-b py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <strong className="break-words">{item.name}</strong>
                  <span className="tabular-nums">
                    總價 {formatContractPrice(item.priceMinor, item.currency)}
                  </span>
                </div>
                <p>
                  數量：{item.quantity} {item.unit}
                </p>
                <p>交付：{item.delivery || '未記載'}</p>
                <p>驗收：{item.acceptance || '未記載'}</p>
                {version === latest &&
                  contractId &&
                  renderItemTraces?.({
                    contractId,
                    itemId: item.id,
                    traces: traces.filter((trace) => trace.itemId === item.id),
                  })}
              </li>
            ))}
          </ul>
          <h3>證據版本</h3>
          <ul>
            {baseline.evidence.map((ref) => (
              <li key={ref.revisionId}>{renderEvidence?.(ref)}</li>
            ))}
          </ul>
        </article>
      ))}
    </section>
  )
}
