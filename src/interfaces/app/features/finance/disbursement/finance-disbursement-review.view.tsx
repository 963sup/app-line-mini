import { formatDateTime, formatNumber } from '@/interfaces/app/i18n/i18n-formatting.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import type { InferOutput } from 'valibot'
import type { disbursementContract } from '../../../../../contexts/operations/contracts/resource-disbursement-disbursement.contract'
import { reviewLabel } from './finance-review-status.view'

type Result = InferOutput<typeof disbursementContract.actions.list.output>
type Page = Extract<Result, { records: unknown }>
type Entry = Page['records'][number]
type Detail = Pick<
  Entry,
  | 'id'
  | 'reason'
  | 'amount'
  | 'interval'
  | 'estimate'
  | 'state'
  | 'beneficiaryId'
  | 'version'
  | 'transactionId'
  | 'reversalId'
>

/** Summary across the authorized scope, independent of the current list page. */
export function CheckoutSummary({ summary }: { summary: NonNullable<Page['checkoutSummary']> }) {
  return <p>{m.checkout_totals(summary)}</p>
}

/** Display immutable evidence and the actual decision without triggering a write. */
export function ReviewDetail({ record }: { record: Detail }) {
  return (
    <div className="grid gap-1 text-sm">
      <p className="font-medium">
        {record.interval ? m.check_out() : record.reason} ·{' '}
        {record.amount !== null && <>{formatNumber(record.amount)} P · </>}{' '}
        {reviewLabel(record.state)}
      </p>
      {record.interval && (
        <p>
          {m.check_in_out_interval()} · {formatDateTime(record.interval.checkedInAt)} –{' '}
          {formatDateTime(record.interval.checkedOutAt)}
        </p>
      )}
      {record.estimate && (
        <p>
          {m.checkout_rate_summary({
            minutes: record.estimate.intervalMinutes,
            points: record.estimate.points,
            version: record.estimate.version,
          })}{' '}
          ·{' '}
          {record.estimate.suggestedPoints === null
            ? m.checkout_overflow()
            : m.checkout_suggestion({ points: formatNumber(record.estimate.suggestedPoints) })}
        </p>
      )}
      <p className="break-all">
        {m.beneficiary()} {record.beneficiaryId}
      </p>
      <p className="break-all">
        {m.intent()} {record.id} · v{record.version}
      </p>
      {record.transactionId && (
        <p className="break-all">
          {m.original_points_transaction()} {record.transactionId}
        </p>
      )}
      {record.reversalId && (
        <p className="break-all">
          {m.reversal_transaction()} {record.reversalId}
        </p>
      )}
    </div>
  )
}

/** Select one source record, including the repository for organization-wide reviews. */
export function RecordPicker({
  records,
  recordId,
  pendingOnly,
  disabled,
  onSelect,
}: {
  records: ReadonlyArray<
    Pick<
      Entry,
      | 'id'
      | 'kind'
      | 'repositoryId'
      | 'beneficiaryId'
      | 'submittedAt'
      | 'reason'
      | 'amount'
      | 'state'
    >
  >
  recordId: string
  pendingOnly: boolean
  disabled: boolean
  onSelect: (id: string) => void
}) {
  return (
    <label className="grid gap-1">
      {m.financial_records()}
      <NativeSelect value={recordId} disabled={disabled} onChange={(e) => onSelect(e.target.value)}>
        <NativeSelectOption value="">{m.select_record()}</NativeSelectOption>
        {records.map((record) => (
          <NativeSelectOption key={record.id} value={record.id}>
            {pendingOnly && record.repositoryId + ' · '}
            {record.kind === 'checkout'
              ? [m.check_out(), record.beneficiaryId, formatDateTime(record.submittedAt)].join(
                  ' · ',
                )
              : record.reason}{' '}
            · {record.amount !== null && <>{record.amount} P · </>} {reviewLabel(record.state)}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </label>
  )
}

/** Approve or reject the selected version. Only checkout approvals collect an amount. */
export function ReviewForm({
  action,
  disabled,
  checkout,
  onDecide,
  label,
}: {
  action: 'approve' | 'reject'
  disabled: boolean
  checkout: boolean
  onDecide: (amount?: number) => void
  label: string
}) {
  if (action === 'reject')
    return (
      <Button type="button" disabled={disabled} onClick={() => onDecide()}>
        {label}
      </Button>
    )
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        onDecide(checkout ? Number(new FormData(event.currentTarget).get('amount')) : undefined)
      }}
    >
      {checkout && (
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
      )}
      <Button type="submit" disabled={disabled}>
        {label}
      </Button>
    </form>
  )
}
