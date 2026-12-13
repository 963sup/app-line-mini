import { currencyFormatter } from '@/app/i18n/formatting'
import * as m from '@/app/i18n/generated/messages.js'
import { failureCode, failureText } from '@/app/feedback/failure-text'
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
  const format = currencyFormatter(currency)
  const digits = format.resolvedOptions().maximumFractionDigits ?? 2
  return format.format(priceMinor / 10 ** digits)
}

export const registrationFields = [
  ['title', m.label_contract_name],
  ['partyA', m.label_party_a],
  ['partyB', m.label_party_b],
  ['terms', m.label_effective_terms],
] as const
/** Shared form labels and required-state metadata for manual and recognized items. */
export const itemFields = [
  ['name', m.contract_item, true],
  ['quantity', m.label_quantity, true],
  ['unit', m.label_unit, true],
  ['priceMinor', m.label_total_price_minor_currency_units, true],
  ['currency', m.label_currency_code, true],
  ['delivery', m.label_delivery_conditions, false],
  ['acceptance', m.label_acceptance_conditions, false],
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
  if (query.isPending) return <p role="status">{m.loading_contracts()}</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {m.retry()}
        </Button>
      </p>
    )
  if (!query.data) return <p role="status">{m.contract_unavailable()}</p>
  if (query.data.contracts)
    return (
      <section className="grid gap-4">
        <h2 className="text-lg font-semibold">{m.contracts_nav()}</h2>
        {evidencePicker && (
          <details>
            <summary className="w-fit cursor-pointer py-1 hover:underline text-sm font-medium">
              New contract
            </summary>
            <form onSubmit={register} className="grid max-w-xl gap-3">
              <fieldset disabled={submit.isPending} className="grid gap-2">
                <legend>{m.register_effective_contract()}</legend>
                {registrationFields.map(([name, label]) => (
                  <label className="grid gap-1" key={name}>
                    {label()}
                    <Input required name={name} maxLength={512} />
                  </label>
                ))}
                {itemRows.map((row, index) => (
                  <fieldset className="grid gap-2" key={row}>
                    <legend>
                      {m.contract_item()} {index + 1}
                    </legend>
                    {itemFields.map(([name, label, required]) => (
                      <label key={name}>
                        {label()}
                        <Input
                          required={required}
                          name={row + '.' + name}
                          maxLength={512}
                          placeholder={required ? undefined : m.optional_if_unrecorded()}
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
                        {m.remove_contract_item()}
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
                  {m.add_contract_item()}
                </Button>
                {evidencePicker}
                <Button size="sm" variant="default" type="submit">
                  {m.register_contract()}
                </Button>
              </fieldset>
              {submit.isError && (
                <p role="alert">
                  {failureText(submit.error)}
                  {failureCode(submit.error) === 'invalid-evidence' && m.contract_valid_evidence()}
                  {failureCode(submit.error) === 'invalid' && m.contract_verify_parties()}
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
          <p>{m.no_contracts()}</p>
        )}
      </section>
    )
  const traces = query.data.traces ?? []
  const latest = query.data.history?.[0]?.version
  return (
    <section className="grid gap-4">
      {evidencePicker && contractId && latest !== undefined && (
        <details>
          <summary className="cursor-pointer">{m.append_contract_items()}</summary>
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
                  {label()}
                  <Input
                    name={name}
                    required={required}
                    maxLength={512}
                    placeholder={required ? undefined : m.optional_if_unrecorded()}
                  />
                </label>
              ))}
              {evidencePicker}
              <Button size="sm" variant="default" type="submit">
                {m.confirm_append_contract_items()}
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
            {m.effective_baseline()} {version} · {baseline.parties.join('／')}
          </p>
          <p className="whitespace-pre-wrap">{baseline.terms}</p>
          <h3 className="font-semibold">{m.contract_item()}</h3>
          <ul className="grid max-w-3xl gap-3">
            {baseline.items.map((item) => (
              <li key={item.id} className="grid min-w-0 gap-2 border-b py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <strong className="break-words">{item.name}</strong>
                  <span className="tabular-nums">
                    {m.total_price()} {formatContractPrice(item.priceMinor, item.currency)}
                  </span>
                </div>
                <p>
                  {m.quantity_label()}
                  {item.quantity} {item.unit}
                </p>
                <p>
                  {m.delivery_label()}
                  {item.delivery || m.not_recorded()}
                </p>
                <p>
                  {m.acceptance_label()}
                  {item.acceptance || m.not_recorded()}
                </p>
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
          <h3>{m.evidence_revision()}</h3>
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
