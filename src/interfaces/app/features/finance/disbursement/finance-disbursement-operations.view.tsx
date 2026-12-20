import type { BudgetScope } from '../../../../../contexts/operations/contracts/resource-client.api'
import { refreshFamilies } from '../../../query/query-refresh.model'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import {
  CheckoutSummary,
  RecordPicker,
  ReviewDetail,
  ReviewForm,
} from './finance-disbursement-review.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import * as v from 'valibot'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { failureText } from '../../../feedback/feedback-failure-text.model'
import { disbursementContract } from '../../../../../contexts/operations/contracts/resource-disbursement-disbursement.contract'
import type { DisbursementInput } from '../../../../../contexts/operations/contracts/resource-disbursement-disbursement.contract'
import { run } from '../../../../../contexts/operations/adapters/inbound/functions/resource/financial/disbursement/disbursement.functions'
import { disbursementQueryScope } from '../finance-query-keys.model'

type Action = Exclude<DisbursementInput['action'], 'history'>
const labels: Record<Action, string> = {
  get submit() {
    return m.label_submit_points_request()
  },
  get read() {
    return m.label_view_request_or_reward()
  },
  get list() {
    return m.financial_records()
  },
  get approve() {
    return m.label_approve_and_award_points()
  },
  get reject() {
    return m.label_reject_request()
  },
  get withdraw() {
    return m.label_withdraw_request()
  },
  get grant() {
    return m.label_award_budget_reward()
  },
  get recipients() {
    return m.label_view_recipients()
  },
  get reverse() {
    return m.label_reverse_and_restore_budget()
  },
  get reconcile() {
    return m.label_reconcile_source_transaction()
  },
}

function FinancialAction({
  subject,
  target,
  action,
  evidencePicker,
  onReconcile,
}: {
  subject: string
  target: BudgetScope
  action: Action
  evidencePicker?: ReactNode
  onReconcile?: () => Promise<void>
}) {
  const cache = useQueryClient()
  const [after, setAfter] = useState<string>()
  const [recordId, setRecordId] = useState('')
  const [recipientId, setRecipientId] = useState('')
  const [recipientAfter, setRecipientAfter] = useState<string>()
  const base = { ...target, expectedSubject: subject }
  const review = action === 'approve' || action === 'reject'
  const decision = review || action === 'withdraw' || action === 'reverse'
  const needsRecord = decision || action === 'read' || action === 'reconcile'
  const roster = useQuery({
    queryKey: [...disbursementQueryScope(subject), 'recipients', target, recipientAfter ?? null],
    queryFn: () => run({ data: { ...base, action: 'recipients', after: recipientAfter } }),
    enabled: action === 'grant' || action === 'recipients',
  })
  const recipients =
    roster.data && 'recipients' in roster.data && !roster.isFetching && !roster.isError
      ? roster.data
      : undefined
  const pendingOnly = !!target.organizationId && review
  const summary = action === 'list' && !!target.repositoryId
  const list = useQuery({
    queryKey: [...disbursementQueryScope(subject), target, pendingOnly, summary, after ?? null],
    queryFn: () => run({ data: { ...base, action: 'list', after, pendingOnly, summary } }),
    enabled:
      action === 'list' ||
      needsRecord ||
      (action === 'submit' && !!target.repositoryId && !!target.organizationId),
  })
  const listNextCursor = list.data && 'nextCursor' in list.data ? list.data.nextCursor : undefined
  const records =
    list.data && 'records' in list.data && !list.isFetching && !list.isError
      ? list.data.records
      : []
  // Remount the form when a refetch observes a different budget. A retry keeps
  // the original mutation variables, including both observed generations.
  const source = action === 'grant' ? roster.data : action === 'submit' ? list.data : undefined
  const generation =
    source && 'affiliationVersion' in source
      ? {
          affiliationVersion: source.affiliationVersion,
          ownerGeneration: source.ownerGeneration,
        }
      : undefined
  const selected = records.find((record) => record.id === recordId)

  const [inputError, setInputError] = useState(false)
  const mutation = useMutation({
    networkMode: 'always',
    mutationFn: (data: DisbursementInput) => run({ data }),
    onSettled: async (result, error, input) => {
      if (
        ['read', 'reconcile', 'list', 'recipients', 'history'].includes(input.action) ||
        (!error && result?.status !== 'ok')
      )
        return
      await refreshFamilies(cache, [disbursementQueryScope(subject)])
      await onReconcile?.()
    },
  })
  if (action === 'submit' && (!target.repositoryId || !target.organizationId))
    return <p>{m.member_claim_evidence_required()}</p>
  const result = mutation.data && 'record' in mutation.data ? mutation.data.record : undefined
  function submit(input: unknown) {
    const parsed = v.safeParse(disbursementContract.input, input)
    setInputError(!parsed.success)
    if (parsed.success) mutation.mutate(parsed.output)
  }
  return (
    <section aria-label={labels[action]} className="ui-panel grid min-w-0 gap-3">
      {(action === 'list' || needsRecord) && (
        <>
          {pendingOnly && <h3>{m.label_pending_review()}</h3>}
          {summary &&
            !list.isFetching &&
            !list.isError &&
            list.data &&
            'checkoutSummary' in list.data &&
            list.data.checkoutSummary && <CheckoutSummary summary={list.data.checkoutSummary} />}
          {list.isFetching && <p role="status">{m.loading_financial_records()}</p>}
          {list.isError && <p role="alert">{failureText(list.error)}</p>}
          {list.data && list.data.status !== 'ok' && <p role="alert">{failureText(list.data)}</p>}
          {!list.isFetching && list.data?.status === 'ok' && !records.length && (
            <p>{m.no_readable_financial_records()}</p>
          )}
          {action === 'list' && (
            <ul className="resource-list">
              {records.map((record) => (
                <li className="resource-list-row" key={record.id}>
                  {<ReviewDetail record={record} />}
                </li>
              ))}
            </ul>
          )}
          {needsRecord && (
            <RecordPicker
              records={records}
              recordId={recordId}
              pendingOnly={pendingOnly}
              disabled={mutation.isPending || mutation.isError}
              onSelect={(id) => {
                setRecordId(id)
                setInputError(false)
                mutation.reset()
              }}
            />
          )}
          {selected && <ReviewDetail record={selected} />}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              type="button"
              onClick={() => void list.refetch()}
              disabled={list.isFetching || mutation.isPending}
            >
              {m.reload_records()}
            </Button>
            {after && (
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending || mutation.isError}
                onClick={() => {
                  setAfter(undefined)
                  setRecordId('')
                }}
              >
                {m.first_page()}
              </Button>
            )}
            {listNextCursor && (
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending || mutation.isError}
                onClick={() => {
                  setAfter(listNextCursor)
                  setRecordId('')
                }}
              >
                {m.next_page()}
              </Button>
            )}
          </div>
        </>
      )}
      {(action === 'grant' || action === 'recipients') && (
        <>
          {roster.isFetching && <p role="status">{m.loading_current_roster()}</p>}
          {roster.isError && <p role="alert">{failureText(roster.error)}</p>}
          {roster.data && roster.data.status !== 'ok' && (
            <p role="alert">{failureText(roster.data)}</p>
          )}
          {action === 'recipients' && (
            <ul className="resource-list">
              {recipients?.recipients.map((row) => (
                <li key={row.id} className="resource-list-row">
                  {row.name}
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            {recipientAfter && (
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending || mutation.isError}
                onClick={() => {
                  setRecipientAfter(undefined)
                  setRecipientId('')
                }}
              >
                {m.first_members_page()}
              </Button>
            )}
            {recipients?.nextCursor && (
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending || mutation.isError}
                onClick={() => {
                  setRecipientAfter(recipients.nextCursor ?? undefined)
                  setRecipientId('')
                }}
              >
                {m.next_members_page()}
              </Button>
            )}
          </div>
        </>
      )}
      {action === 'submit' && list.isFetching && (
        <p role="status">{m.loading_financial_records()}</p>
      )}
      {action === 'submit' && list.isError && <p role="alert">{failureText(list.error)}</p>}
      {action === 'submit' && list.data && list.data.status !== 'ok' && (
        <p role="alert">{failureText(list.data)}</p>
      )}
      {review ? (
        <ReviewForm
          key={JSON.stringify([recordId, selected?.version])}
          action={action}
          label={labels[action]}
          checkout={selected?.kind === 'checkout'}
          disabled={
            mutation.isPending ||
            mutation.isError ||
            selected?.state !== 'pending' ||
            selected.beneficiaryId === subject
          }
          onDecide={(amount) => {
            if (selected)
              submit({
                ...base,
                action,
                repositoryId: selected.repositoryId,
                id: selected.id,
                version: selected.version,
                ...(amount !== undefined && { amount }),
              })
          }}
        />
      ) : (
        action !== 'list' &&
        action !== 'recipients' && (
          <form
            key={JSON.stringify(generation)}
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              const form = new FormData(e.currentTarget)
              const string = (name: string) => formText(form.get(name)).trim()
              const common = { ...base, action }
              let input: unknown
              if (action === 'submit')
                input = {
                  ...common,
                  ...generation,
                  id: crypto.randomUUID(),
                  amount: Number(form.get('amount')),
                  reason: string('reason'),
                  evidence: { fileId: string('fileId'), revisionId: string('revisionId') },
                }
              else if (action === 'grant')
                input = {
                  ...common,
                  ...generation,
                  id: crypto.randomUUID(),
                  amount: Number(form.get('amount')),
                  reason: string('reason'),
                  beneficiaryId: string('beneficiaryId'),
                }
              else if (decision)
                input = {
                  ...common,
                  id: selected?.id,
                  version: selected?.version,

                  ...(action === 'reverse' && { reason: string('reason') }),
                }
              else input = { ...common, id: selected?.id }
              submit(input)
            }}
          >
            {action === 'grant' && (
              <label className="grid gap-1">
                {m.beneficiary_user()}
                <NativeSelect
                  name="beneficiaryId"
                  value={recipientId}
                  disabled={mutation.isPending || mutation.isError}
                  onChange={(e) => setRecipientId(e.target.value)}
                  required
                >
                  <NativeSelectOption value="">{m.select_member()}</NativeSelectOption>
                  {recipients?.recipients.map((row) => (
                    <NativeSelectOption key={row.id} value={row.id}>
                      {row.name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </label>
            )}
            {(action === 'submit' || action === 'grant') && (
              <label className="grid gap-1">
                {m.points_amount()}
                <Input
                  key={recordId}
                  name="amount"
                  type="number"
                  min={1}
                  max={Number.MAX_SAFE_INTEGER}
                  step={1}
                  required
                />
              </label>
            )}
            {(action === 'submit' || action === 'grant' || action === 'reverse') && (
              <label className="grid gap-1">
                {m.purpose_reason()}
                <Input name="reason" maxLength={512} required />
              </label>
            )}
            {action === 'submit' && (evidencePicker ?? <p>{m.receipt_required()}</p>)}
            <Button
              type="submit"
              disabled={
                mutation.isPending ||
                mutation.isError ||
                ((action === 'grant' || action === 'submit') && !generation) ||
                (action === 'submit' && (list.isError || list.isFetching)) ||
                (needsRecord && !selected) ||
                (action === 'grant' &&
                  !recipients?.recipients.some((row) => row.id === recipientId)) ||
                (action === 'submit' && !evidencePicker)
              }
            >
              {labels[action]}
            </Button>
          </form>
        )
      )}
      {inputError && <p role="alert">{m.verify_scope_amount_beneficiary()}</p>}
      {mutation.variables && 'id' in mutation.variables && (
        <p className="text-xs break-all">
          {m.current_intent()} {mutation.variables.id}
        </p>
      )}
      {mutation.isError && (
        <>
          <p role="alert">{m.retry_finance_intent({ error: failureText(mutation.error) })}</p>
          <Button variant="outline" onClick={() => mutation.mutate(mutation.variables)}>
            {m.replay_operation()}
          </Button>
        </>
      )}
      {mutation.data && mutation.data.status !== 'ok' && (
        <p role="alert">{failureText(mutation.data)}</p>
      )}
      {result && (
        <div role="status" className="grid gap-2">
          <p>{m.operation_completed()}</p>
          {<ReviewDetail record={result} />}
        </div>
      )}
      {mutation.data && 'reconciliation' in mutation.data && (
        <p role="status">
          {
            {
              matched: m.original_transaction_consistent(),
              mismatch: m.source_transaction_mismatch(),
              'not-executed': m.no_executed_transactions(),
            }[mutation.data.reconciliation]
          }
        </p>
      )}
    </section>
  )
}

/** Shares the authorized source interaction across Finance pages. */
export function DisbursementOperations({
  subject,
  target,
  actions,
  initialAction,
  evidencePicker,
  onReconcile,
}: {
  subject: string
  target: BudgetScope
  actions: ReadonlyArray<Action>
  initialAction?: Action
  evidencePicker?: ReactNode
  onReconcile?: () => Promise<void>
}) {
  const [action, select] = useState<Action | undefined>(
    initialAction && actions.includes(initialAction) ? initialAction : undefined,
  )
  return (
    <section aria-label={m.finance_intent_operations()} className="grid min-w-0 gap-3">
      <div role="group" aria-label={m.finance_named_operations()} className="flex flex-wrap gap-2">
        {actions.map((intent) => (
          <Button
            key={intent}
            type="button"
            variant={intent === action ? 'default' : 'outline'}
            data-operation-id={disbursementContract.actions[intent].operationId}
            aria-pressed={action === intent}
            onClick={() => select(intent)}
          >
            {labels[intent]}
          </Button>
        ))}
      </div>
      {action && (
        <FinancialAction
          key={JSON.stringify([subject, target, action])}
          subject={subject}
          target={target}
          action={action}
          evidencePicker={action === 'submit' ? evidencePicker : undefined}
          onReconcile={onReconcile}
        />
      )}
    </section>
  )
}
