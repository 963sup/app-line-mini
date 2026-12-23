import { UserName } from '@/interfaces/app/query/query-user-name.view'
import { formatDateTime, formatNumber } from '@/interfaces/app/i18n/i18n-formatting.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { run } from '../../../../../contexts/operations/adapters/inbound/functions/resource/financial/budget/budget.functions'

type BudgetRead = Extract<Awaited<ReturnType<typeof run>>, { budget: unknown }>

/** Show capacity and policy from one confirmed budget version. */
export function BudgetSummary({
  result,
  showRate,
  showHistory,
}: {
  result: BudgetRead
  showRate: boolean
  showHistory: boolean
}) {
  const record = result.budget
  const rate = result.checkoutRate
  return (
    <>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <dt>{m.approved_capacity()}</dt>
        <dd>{formatNumber(record.capacity)} P</dd>
        <dt>{m.child_allocation()}</dt>
        <dd>{formatNumber(record.allocated)} P</dd>
        <dt>{m.direct_consumption()}</dt>
        <dd>{formatNumber(record.consumed)} P</dd>
        <dt>{m.available_budget()}</dt>
        <dd>{formatNumber(result.available)} P</dd>
        <dt>{m.version()}</dt>
        <dd>{record.version}</dd>
        <dt>{m.affiliation_ownership_generation()}</dt>
        <dd>
          {record.affiliationVersion} / {record.ownerGeneration}
        </dd>
      </dl>
      {showRate && (
        <p>
          {rate
            ? m.checkout_rate_summary({
                minutes: rate.intervalMinutes,
                points: rate.points,
                version: rate.version,
              })
            : m.checkout_manual()}
        </p>
      )}

      {showHistory && result.rateChanges?.length ? (
        <details>
          <summary>{m.rate_history()}</summary>
          <ol>
            {result.rateChanges.map((change) => (
              <li key={change.budgetVersion}>
                {formatDateTime(change.changedAt)} · <UserName id={change.actorId} /> ·{' '}
                {change.rate
                  ? m.checkout_rate_summary({
                      minutes: change.rate.intervalMinutes,
                      points: change.rate.points,
                      version: change.budgetVersion,
                    })
                  : m.checkout_manual() + ' · v' + change.budgetVersion}
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </>
  )
}
