import { formatDateTime, formatNumber } from '@/interfaces/app/i18n/i18n-formatting.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import type { run } from '../../../../../contexts/operations/adapters/inbound/functions/resource/financial/points/points.functions'

type Ledger = Extract<Awaited<ReturnType<typeof run>>, { transactions: unknown }>
type Transaction = Ledger['transactions'][number]
type Names = Readonly<Record<string, string>>

/** Only the confirmed balance supplied by Points is displayed. */
export function PointsBalance({ name, balance }: { name: string; balance: number }) {
  return (
    <div className="ui-panel-spacious">
      <p className="text-muted-foreground">{m.available_points_named({ name })}</p>
      <p className="text-3xl font-semibold tabular-nums">
        <span>{formatNumber(balance)}</span>{' '}
        <span className="text-base text-muted-foreground">P</span>
      </p>
    </div>
  )
}
function TransactionDetail({
  entry,
  organizationNames,
}: {
  entry: Transaction
  organizationNames: Names
}) {
  return (
    <>
      <div className="flex justify-between gap-2">
        <span className="wrap-anywhere">{entry.reason}</span>
        <span className="tabular-nums">
          {entry.delta > 0 ? '+' : ''}
          {formatNumber(entry.delta)} P
        </span>
      </div>
      <p className="text-sm text-muted-foreground">
        {'sourceOrganizationId' in entry && entry.sourceOrganizationId
          ? (organizationNames[entry.sourceOrganizationId] ?? entry.sourceOrganizationId) + ' · '
          : ''}
        {m.points_transaction_details({
          date: formatDateTime(entry.occurredAt),
          balance: entry.balanceAfter,
          version: entry.version,
        })}
      </p>
      {entry.financeIntentId && (
        <p className="text-sm break-all">
          {m.finance_intent()} {entry.financeIntentId}
        </p>
      )}
      {entry.reversalOf && (
        <p className="text-sm">
          {m.reverse()} {entry.reversalOf.slice(0, 12)}
        </p>
      )}
    </>
  )
}

/** Keep receipt disclosure local to this account and page. Callers provide eligible actions. */
export function TransactionList({
  transactions,
  organizationNames,
  renderCheckout,
  onReverse,
  disabled,
}: {
  transactions: ReadonlyArray<Transaction>
  organizationNames: Names
  renderCheckout?: (id: string, transactionId: string) => ReactNode
  onReverse?: (id: string) => void
  disabled: boolean
}) {
  const [expanded, setExpanded] = useState<string>()
  return (
    <ul className="resource-list">
      {transactions.map((entry) => (
        <li key={entry.id} className="grid gap-1 resource-list-row">
          <TransactionDetail entry={entry} organizationNames={organizationNames} />
          {renderCheckout &&
            entry.financeIntentId &&
            /^[a-f0-9]{64}$/.test(entry.financeIntentId) && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  aria-expanded={expanded === entry.id}
                  onClick={() => setExpanded(expanded === entry.id ? undefined : entry.id)}
                >
                  {m.find_checkout()}
                </Button>
                {expanded === entry.id && renderCheckout(entry.financeIntentId, entry.id)}
              </>
            )}
          {onReverse &&
            entry.type !== 'reverse' &&
            !entry.financeIntentId &&
            !transactions.some((other) => other.reversalOf === entry.id) && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={disabled}
                onClick={() => onReverse(entry.id)}
              >
                {m.reverse()}
              </Button>
            )}
        </li>
      ))}
    </ul>
  )
}
