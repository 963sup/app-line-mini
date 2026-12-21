import { formatDateTime, formatNumber } from '@/interfaces/app/i18n/i18n-formatting.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'

const labels = {
  pending: m.label_pending_review,
  executed: m.label_executed,
  rejected: m.rejected,
  reversed: m.label_reversed,
  withdrawn: m.label_withdrawn,
}

/** Resolve localized labels at render time across personal and manager views. */
export function reviewLabel(state: keyof typeof labels) {
  return labels[state]()
}

/** Show the source timestamp and confirmed amount, without a local estimate. */
export function CheckoutReviewStatus({
  state,
  suggestedPoints,
  amount,
  time,
}: {
  state: keyof typeof labels
  suggestedPoints?: number | null
  amount: number | null
  time: number
}) {
  return (
    <span>
      {formatDateTime(time)} · {state === 'executed' ? m.points_credited() : reviewLabel(state)}
      {state === 'pending' && suggestedPoints !== undefined && (
        <>
          {' '}
          ·{' '}
          {suggestedPoints === null
            ? m.checkout_overflow()
            : m.checkout_suggestion({ points: formatNumber(suggestedPoints) })}
        </>
      )}
      {amount !== null &&
        (state === 'executed' || state === 'reversed') &&
        ' · ' + (state === 'executed' ? '+' : '−') + formatNumber(amount) + ' P'}
    </span>
  )
}

/** Localized outcome from the authoritative reconciliation result. */
export function reconciliationLabel(state: 'matched' | 'mismatch' | 'not-executed') {
  return {
    matched: m.original_transaction_consistent,
    mismatch: m.source_transaction_mismatch,
    'not-executed': m.no_executed_transactions,
  }[state]()
}
