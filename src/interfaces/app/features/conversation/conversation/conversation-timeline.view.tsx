import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { day, expenseLabels, useConfirmedItems } from './conversation-confirmed-items.model'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { Button } from '@/interfaces/shadcn/components/ui/button'

/** Read-only chronology of confirmed conversation items visible to the signed-in subject.
 * Uses the same authorized read as tools; this is not repository activity history.
 */
export function ConversationTimeline({ subject }: { subject: string }) {
  const query = useConfirmedItems(subject)
  const rows = [...(query.data?.items ?? [])].sort(
    (a, b) =>
      day(b).localeCompare(day(a)) ||
      b.at - a.at ||
      a.sourceId.localeCompare(b.sourceId) ||
      a.itemId.localeCompare(b.itemId),
  )
  return (
    <section className="grid min-w-0 gap-3">
      <h2 className="font-semibold">{m.label_timeline()}</h2>
      <p className="text-xs text-muted-foreground">{m.confirmed_timeline_description()}</p>
      {query.isPending ? (
        <p role="status">{m.loading_timeline()}</p>
      ) : query.isError ? (
        <p role="alert">
          {failureText(query.error)}{' '}
          <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
            {m.retry()}
          </Button>
        </p>
      ) : rows.length ? (
        <ol className="grid min-w-0 gap-3 border-s ps-4">
          {rows.map((row) => (
            <li
              key={JSON.stringify([row.repositoryId, row.sourceId, row.itemId])}
              className="grid min-w-0 gap-1 wrap-anywhere"
            >
              <span className="text-xs text-muted-foreground">
                {('date' in row.item && row.item.date === null) ||
                (row.item.kind === 'task' && !('date' in row.item)) ? (
                  m.date_undecided()
                ) : (
                  <time dateTime={day(row)}>{day(row)}</time>
                )}
              </span>
              <p className="text-sm font-medium">{row.item.title}</p>
              {'assignee' in row.item && row.item.assignee && (
                <p className="text-xs text-muted-foreground">{row.item.assignee}</p>
              )}
              {row.completedAt != null && (
                <span className="text-xs text-muted-foreground">{m.resolved()}</span>
              )}
              {row.item.kind === 'expense' && (
                <p className="text-xs text-muted-foreground">
                  {row.item.currency} {row.item.amount} ·{' '}
                  {expenseLabels[row.expense?.state ?? 'awaiting-evidence']}
                </p>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">{m.no_matching_confirmed_items()}</p>
      )}
    </section>
  )
}
