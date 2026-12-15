import * as m from '@/app/i18n/generated/messages.js'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { failureText } from '@/app/feedback/failure-text'
import { taskListOptions } from './task-query'

/** Shows unfinished personal tasks from the first source page, never claiming completeness across pages. */
export function TaskPreview({ subject }: { subject: string }) {
  const query = useInfiniteQuery(taskListOptions({ subject, ownerId: subject }))
  if (query.isPending) return <p role="status">{m.loading_tasks()}</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {m.retry()}
        </Button>
      </p>
    )
  const first = query.data.pages.at(0)
  const rows = (first?.rows ?? []).filter((row) => !row.completed)
  return (
    <div className="grid gap-2">
      {rows.length ? (
        <ul className="resource-list">
          {rows.slice(0, 5).map((row) => (
            <li key={row.id} className="resource-list-row wrap-anywhere">
              <span>{row.title}</span>
              <span className="text-xs text-muted-foreground">
                {row.date ?? m.date_undecided()}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          {first?.nextCursor ? m.no_items_continue_search() : m.no_open_personal_tasks()}
        </p>
      )}
      {(rows.length > 5 || first?.nextCursor) && (
        <p className="text-xs text-muted-foreground">{m.continue_full_list()}</p>
      )}
    </div>
  )
}
