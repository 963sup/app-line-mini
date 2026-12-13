import * as m from '@/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as v from 'valibot'
import { contract } from '../../../../contexts/finance/contracts/operations/expense-claim/expense-claim.contract'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import { failureText } from '../../../feedback/failure-text'
import { operateExpenseClaim as operate } from './operation'

type Command = Extract<v.InferOutput<typeof contract.input>, { expectedSubject: string }>
export type UserExpenseAction = Exclude<Command['action'], 'approvePersonal' | 'rejectPersonal'>
type Overview = Extract<v.InferOutput<typeof contract.actions.personal.output>, { status: 'ok' }>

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

/** Personal reporting preserves the same draft and claim query for all entry points. */
export function UserExpenses({
  subject,
  operation,
  mode = 'all',
}: {
  subject: string
  operation?: UserExpenseAction
  mode?: 'all' | 'application' | 'progress'
}) {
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
  const show = (action: UserExpenseAction) =>
    (mode !== 'application' || action !== 'personal') &&
    (mode !== 'progress' || action === 'personal') &&
    (operation === undefined || operation === action)

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draftId) return
    const data = new FormData(event.currentTarget)
    const currency = data.get('currency')
    if (currency !== 'TWD' && currency !== 'JPY' && currency !== 'USD') return
    const fields = {
      expectedSubject: subject,
      id: draftId,
      title: String(data.get('title')),
      amount: String(data.get('amount')),
      currency,
    } as const
    write.mutate(
      draft
        ? { ...fields, action: 'updateDraft', version: draft.version }
        : { ...fields, action: 'createDraft' },
    )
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
    <section
      aria-label={
        mode === 'progress' ? m.personal_application_progress() : m.personal_application()
      }
      className={mode === 'all' ? 'grid gap-3' : 'ui-panel grid gap-3'}
    >
      <h2>{mode === 'progress' ? m.personal_application_progress() : m.personal_application()}</h2>
      {overview.isPending && <p role="status">{m.loading_expense_applications()}</p>}
      {overview.isError && <p role="alert">{failureText(overview.error)}</p>}
      {write.isError && <p role="alert">{failureText(write.error)}</p>}
      {(operation || mode === 'application') && write.isSuccess && (
        <p role="status">{m.operation_completed()}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {show('createDraft') && (
          <Button
            variant="outline"
            disabled={write.isPending}
            onClick={() => setDraftId(crypto.randomUUID())}
          >
            {m.add_application_draft()}
          </Button>
        )}
        {mode !== 'progress' && operation === 'personal' && (
          <ul aria-label={m.application_draft()}>
            {overview.data?.drafts.map(({ id, title }) => (
              <li key={id}>{title}</li>
            ))}
          </ul>
        )}
        {mode !== 'progress' &&
          operation !== 'personal' &&
          operation !== 'createDraft' &&
          overview.data?.drafts.map(({ id, title }) => (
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
      {draftId && show(draft ? 'updateDraft' : 'createDraft') && (
        <form key={draftId + ':' + draft?.version} onSubmit={save} className="grid max-w-lg gap-2">
          <label>
            {m.expense_description()}
            <Input name="title" defaultValue={draft?.title} required maxLength={512} />
          </label>
          <label>
            {m.amount()}
            <Input
              name="amount"
              inputMode="decimal"
              defaultValue={draft?.amount}
              required
              maxLength={12}
            />
          </label>
          <label>
            {m.currency()}{' '}
            <NativeSelect
              className="w-full max-w-full"
              name="currency"
              defaultValue={draft?.currency ?? 'TWD'}
            >
              <NativeSelectOption>TWD</NativeSelectOption>
              <NativeSelectOption>USD</NativeSelectOption>
              <NativeSelectOption>JPY</NativeSelectOption>
            </NativeSelect>
          </label>
          <Button type="submit" disabled={write.isPending}>
            {m.save_draft()}
          </Button>
        </form>
      )}
      {draft && (
        <>
          {show('attachReceipt') && (
            <form
              key={'receipt:' + draft.version}
              onSubmit={(event) => attach(event, draft)}
              className="grid max-w-lg gap-2"
            >
              <label>
                {m.evidence_upload_description()}
                <Input
                  type="file"
                  name="receipt"
                  accept="image/png,image/jpeg,application/pdf"
                  required
                />
              </label>
              {draft.receipt && (
                <p>
                  {m.attached_evidence()}
                  {draft.receipt.name}
                </p>
              )}
              <Button type="submit" variant="outline" disabled={write.isPending}>
                {m.attach_evidence()}
              </Button>
            </form>
          )}
          {show('submitPersonal') && (
            <form onSubmit={(event) => submit(event, draft)} className="grid max-w-lg gap-2">
              <label>
                {m.expense_payer()}{' '}
                <NativeSelect className="w-full max-w-full" name="payerId" required defaultValue="">
                  <NativeSelectOption value="">{m.select_expense_payer()}</NativeSelectOption>
                  {overview.data?.payers.map((payer) => (
                    <NativeSelectOption key={payer.id} value={payer.id}>
                      {payer.name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </label>
              {overview.data?.payers.length === 0 && <p>{m.no_eligible_expense_payer()}</p>}
              <Button
                type="submit"
                disabled={write.isPending || !draft.receipt || !overview.data?.payers.length}
              >
                {m.submit_application()}
              </Button>
            </form>
          )}
        </>
      )}
      {show('personal') && (
        <>
          <h3>{m.application_progress()}</h3>
          {overview.data?.claims.length === 0 && <p>{m.no_submitted_claims()}</p>}
          <ul className="resource-list">
            {overview.data?.claims.map((claim) => (
              <li key={claim.id} className="resource-list-row">
                <strong>{claim.description}</strong>
                <small className="break-all">
                  ID：{claim.id}
                  {m.version_suffix({ version: claim.version })}
                </small>
                <span>
                  {overview.data?.payers.find(({ id }) => id === claim.payerId)?.name ??
                    claim.payerId}
                </span>
                <span>
                  {
                    { pending: m.pending_review(), approved: m.approved(), rejected: m.rejected() }[
                      claim.state
                    ]
                  }
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
