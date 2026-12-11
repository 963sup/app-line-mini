import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as v from 'valibot'
import { contract } from '../../../../contexts/finance/contracts/operations/expense-claim/expense-claim.contract'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import { failureText } from '../../../feedback/failure-text'

type Command = Extract<v.InferOutput<typeof contract.input>, { expectedSubject: string }>
type Overview = Extract<v.InferOutput<typeof contract.output>, { drafts: unknown }>

async function operate(command: Command, signal?: AbortSignal) {
  const response = await fetch(contract.http.path, {
    method: contract.http.method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(v.parse(contract.input, command)),
    signal,
  })
  const result = v.parse(contract.output, await response.json())
  if (result.status !== 'ok') throw result
  if (!response.ok) throw response
  return result
}

async function encodeReceipt(
  file: File,
): Promise<Extract<Command, { action: 'attachReceipt' }>['receipt']> {
  const { type: mediaType, name } = file
  if (mediaType !== 'image/png' && mediaType !== 'image/jpeg' && mediaType !== 'application/pdf')
    throw { status: 'invalid' }
  if (file.size === 0 || file.size > 262_144) throw { status: 'invalid' }
  const bytes = new Uint8Array(await file.arrayBuffer())
  return {
    name,
    mediaType,
    data: btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join('')),
  }
}

export function UserExpenses({ subject }: { subject: string }) {
  const client = useQueryClient()
  const queryKey = ['finance', 'user-expense-claims', subject] as const
  const [draftId, setDraftId] = useState<string>()
  const overview = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const result = await operate({ action: 'personal', expectedSubject: subject }, signal)
      if (!('drafts' in result)) throw new Error('Missing expense claims')
      return result
    },
  })
  const write = useMutation({
    mutationFn: async (command: Command | (() => Promise<Command>)) =>
      operate(typeof command === 'function' ? await command() : command),
    onSuccess: (result) => {
      if ('draft' in result) setDraftId(result.draft.id)
      else setDraftId(undefined)
    },
    onSettled: () => client.invalidateQueries({ queryKey }),
  })
  const draft = overview.data?.drafts.find(({ id }) => id === draftId)

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draftId) return
    const data = new FormData(event.currentTarget)
    const currency = data.get('currency')
    if (currency !== 'TWD' && currency !== 'JPY' && currency !== 'USD') return
    write.mutate({
      action: 'saveDraft',
      expectedSubject: subject,
      id: draftId,
      version: draft?.version,
      title: String(data.get('title')),
      amount: String(data.get('amount')),
      currency,
    })
  }

  function attach(event: FormEvent<HTMLFormElement>, current: Overview['drafts'][number]) {
    event.preventDefault()
    const file = new FormData(event.currentTarget).get('receipt')
    if (!(file instanceof File)) return
    write.mutate(async () => ({
      action: 'attachReceipt',
      expectedSubject: subject,
      id: current.id,
      version: current.version,
      receipt: await encodeReceipt(file),
    }))
  }

  function submit(event: FormEvent<HTMLFormElement>, current: Overview['drafts'][number]) {
    event.preventDefault()
    const payerId = new FormData(event.currentTarget).get('payerId')
    if (typeof payerId !== 'string' || !payerId) return
    write.mutate({
      action: 'submitPersonal',
      expectedSubject: subject,
      id: current.id,
      version: current.version,
      payerId,
    })
  }

  return (
    <section aria-label="個人核銷" className="grid gap-3">
      <h2>個人核銷</h2>
      {overview.isPending && <p role="status">載入核銷案件…</p>}
      {overview.isError && <p role="alert">{failureText(overview.error)}</p>}
      {write.isError && <p role="alert">{failureText(write.error)}</p>}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={write.isPending}
          onClick={() => setDraftId(crypto.randomUUID())}
        >
          新增核銷草稿
        </Button>
        {overview.data?.drafts.map(({ id, title }) => (
          <Button
            key={id}
            variant="ghost"
            disabled={write.isPending}
            aria-pressed={draftId === id}
            onClick={() => setDraftId(id)}
          >
            {title}
          </Button>
        ))}
      </div>
      {draftId && (
        <form key={draftId + ':' + draft?.version} onSubmit={save} className="grid max-w-lg gap-2">
          <label>
            費用說明
            <Input name="title" defaultValue={draft?.title} required maxLength={512} />
          </label>
          <label>
            金額
            <Input
              name="amount"
              inputMode="decimal"
              defaultValue={draft?.amount}
              required
              maxLength={12}
            />
          </label>
          <label>
            幣別{' '}
            <select name="currency" defaultValue={draft?.currency ?? 'TWD'}>
              <option>TWD</option>
              <option>USD</option>
              <option>JPY</option>
            </select>
          </label>
          <Button type="submit" disabled={write.isPending}>
            儲存草稿
          </Button>
        </form>
      )}
      {draft && (
        <>
          <form
            key={'receipt:' + draft.version}
            onSubmit={(event) => attach(event, draft)}
            className="grid max-w-lg gap-2"
          >
            <label>
              收據（PNG、JPEG 或 PDF，最多 256 KiB）
              <Input
                type="file"
                name="receipt"
                accept="image/png,image/jpeg,application/pdf"
                required
              />
            </label>
            {draft.receipt && <p>已附收據：{draft.receipt.name}</p>}
            <Button type="submit" variant="outline" disabled={write.isPending}>
              附上收據
            </Button>
          </form>
          <form onSubmit={(event) => submit(event, draft)} className="grid max-w-lg gap-2">
            <label>
              費用承擔方{' '}
              <select name="payerId" required defaultValue="">
                <option value="">選擇費用承擔方</option>
                {overview.data?.payers.map((payer) => (
                  <option key={payer.id} value={payer.id}>
                    {payer.name}
                  </option>
                ))}
              </select>
            </label>
            {overview.data?.payers.length === 0 && <p>目前沒有具申報資格的費用承擔方。</p>}
            <Button
              type="submit"
              disabled={write.isPending || !draft.receipt || !overview.data?.payers.length}
            >
              正式申報
            </Button>
          </form>
        </>
      )}
      <h3>申報進度</h3>
      {overview.data?.claims.length === 0 && <p>目前沒有已申報的案件。</p>}
      <ul className="resource-list">
        {overview.data?.claims.map((claim) => (
          <li key={claim.id} className="resource-list-row">
            <strong>{claim.description}</strong>
            <span>
              {overview.data?.payers.find(({ id }) => id === claim.payerId)?.name ?? claim.payerId}
            </span>
            <span>
              {{ pending: '待核銷', approved: '已核准', rejected: '已拒絕' }[claim.state]}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
