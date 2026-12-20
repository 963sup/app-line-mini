import { visibleResult } from '../../../query/query-policy.model'
import { refreshFamilies } from '../../../query/query-refresh.model'
import {
  expenseCurrencies,
  isExpenseCurrency,
} from '../../../../../contexts/operations/contracts/resource-client.api'
import { userExpenseClaimsKey } from '../finance-query-keys.model'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type * as v from 'valibot'
import type { expenseClaimContract } from '../../../../../contexts/operations/contracts/resource-expense-claim-expense-claim.contract'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import { failureText } from '../../../feedback/feedback-failure-text.model'
import { operateExpenseClaim } from './finance-operate-expense-claim.model'
import type { ExpenseClaimInput } from './finance-operate-expense-claim.model'

type PersonalExpenseCommand = Extract<ExpenseClaimInput, { expectedSubject: string }>
type Overview = Extract<
  v.InferOutput<typeof expenseClaimContract.actions.personal.output>,
  { status: 'ok' }
>

async function encodeReceipt(
  file: File,
): Promise<Extract<PersonalExpenseCommand, { action: 'attachReceipt' }>['receipt']> {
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
  mode,
}: {
  subject: string
  mode: 'application' | 'progress'
}) {
  const client = useQueryClient()
  const queryKey = userExpenseClaimsKey(subject)
  const [draftId, setDraftId] = useState<string>()
  const overview = visibleResult(
    useQuery({
      queryKey,
      queryFn: async ({ signal }) => {
        const result = await operateExpenseClaim(
          { action: 'personal', expectedSubject: subject },
          signal,
        )
        if (!('drafts' in result)) throw new Error('Missing expense claims')
        return result
      },
    }),
  )
  const write = useMutation({
    networkMode: 'always',
    mutationFn: async (command: PersonalExpenseCommand | (() => Promise<PersonalExpenseCommand>)) =>
      operateExpenseClaim(typeof command === 'function' ? await command() : command),
    onSuccess: (result) => {
      if ('draft' in result) setDraftId(result.draft.id)
      else setDraftId(undefined)
    },
    onSettled: () => refreshFamilies(client, [queryKey]),
  })
  const draft = overview.data?.drafts.find(({ id }) => id === draftId)

  function saveExpenseDraft(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draftId) return
    const data = new FormData(event.currentTarget)
    const currency = data.get('currency')
    if (!isExpenseCurrency(currency)) return
    const fields = {
      expectedSubject: subject,
      id: draftId,
      title: formText(data.get('title')),
      amount: formText(data.get('amount')),
      currency,
    } as const
    write.mutate(
      draft
        ? { ...fields, action: 'updateDraft', version: draft.version }
        : { ...fields, action: 'createDraft' },
    )
  }

  function attachExpenseReceipt(
    event: SubmitEvent<HTMLFormElement>,
    current: Overview['drafts'][number],
  ) {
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

  function submit(event: SubmitEvent<HTMLFormElement>, current: Overview['drafts'][number]) {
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
      className="ui-panel grid gap-3"
    >
      <h2>{mode === 'progress' ? m.personal_application_progress() : m.personal_application()}</h2>
      {overview.isPending && <p role="status">{m.loading_expense_applications()}</p>}
      {overview.isError && <p role="alert">{failureText(overview.error)}</p>}
      {write.isError && <p role="alert">{failureText(write.error)}</p>}
      {mode === 'application' && write.isSuccess && <p role="status">{m.operation_completed()}</p>}
      {mode === 'application' && overview.data && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={write.isPending}
            onClick={() => setDraftId(crypto.randomUUID())}
          >
            {m.add_application_draft()}
          </Button>
          {overview.data.drafts.map(({ id, title }) => (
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
      )}
      {mode === 'application' && overview.data && draftId && (
        <form
          key={draftId + ':' + draft?.version}
          onSubmit={saveExpenseDraft}
          className="grid max-w-lg gap-2"
        >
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
              {expenseCurrencies.map((currency) => (
                <NativeSelectOption key={currency}>{currency}</NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
          <Button type="submit" disabled={write.isPending}>
            {m.save_draft()}
          </Button>
        </form>
      )}
      {mode === 'application' && overview.data && draft && (
        <>
          <form
            key={'receipt:' + draft.version}
            onSubmit={(event) => attachExpenseReceipt(event, draft)}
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
          <form onSubmit={(event) => submit(event, draft)} className="grid max-w-lg gap-2">
            <label>
              {m.expense_payer()}{' '}
              <NativeSelect className="w-full max-w-full" name="payerId" required defaultValue="">
                <NativeSelectOption value="">{m.select_expense_payer()}</NativeSelectOption>
                {overview.data.payers.map((payer) => (
                  <NativeSelectOption key={payer.id} value={payer.id}>
                    {payer.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </label>
            {overview.data.payers.length === 0 && <p>{m.no_eligible_expense_payer()}</p>}
            <Button
              type="submit"
              disabled={write.isPending || !draft.receipt || !overview.data.payers.length}
            >
              {m.submit_application()}
            </Button>
          </form>
        </>
      )}
      {mode === 'progress' && (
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
                  {overview.data.payers.find(({ id }) => id === claim.payerId)?.name ??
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
