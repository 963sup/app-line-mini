import { refreshFamilies } from '../../../query/query-refresh.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import type { SourceReminderTarget } from '../../../../../contexts/communication/contracts/notification-client.api.ts'
import type {
  SourceReminderInput,
  SourceReminderView,
} from '../../../../../contexts/communication/contracts/notification-reminder-source-reminder.contract.ts'
import { run } from '../../../../../contexts/communication/adapters/inbound/functions/iam/reminder/source-reminder.functions'

const scopeKey = (subject: string) => ['notification.sourceReminder', subject] as const
async function request(input: SourceReminderInput) {
  const result = await run({ data: input })
  if (result.status !== 'ok') throw result
  return result.rows
}

function ReminderActions({ subject, row }: { subject: string; row: SourceReminderView }) {
  const cache = useQueryClient()
  const save = useMutation({
    mutationFn: request,
    onSuccess: () => refreshFamilies(cache, [scopeKey(subject)]),
  })
  const base = { subject, target: row.target, version: row.version }
  return (
    <div className="flex flex-wrap gap-2">
      {row.enabled ? (
        <Button
          size="sm"
          variant="outline"
          disabled={save.isPending}
          data-operation-id="notification.sourceReminder.cancel"
          onClick={() => save.mutate({ ...base, action: 'cancel' })}
        >
          {m.cancel_reminder_subscription()}
        </Button>
      ) : (
        <Button
          size="sm"
          variant="outline"
          disabled={save.isPending}
          data-operation-id="notification.sourceReminder.subscribe"
          onClick={() =>
            save.mutate({
              ...base,
              action: 'subscribe',
              identity: row.source.identity,
              dueOn: row.source.dueOn,
            })
          }
        >
          {m.subscribe_deadline_reminder()}
        </Button>
      )}
      {row.delivery && !row.delivery.read && (
        <Button
          size="sm"
          variant="outline"
          disabled={save.isPending}
          data-operation-id="notification.sourceReminder.mark"
          onClick={() =>
            save.mutate({
              ...base,
              action: 'mark',
              dueOn: row.delivery!.dueOn,
              deliveredAt: row.delivery!.deliveredAt,
            })
          }
        >
          {m.mark_read()}
        </Button>
      )}
      {save.isError && <p role="alert">{failureText(save.error)}</p>}
    </div>
  )
}

/** Mounted only after selecting the source reminder operation. */
function SourceReminderControl({
  subject,
  target,
}: {
  subject: string
  target: SourceReminderTarget
}) {
  const query = useQuery({
    queryKey: [...scopeKey(subject), target],
    queryFn: () => request({ subject, target, action: 'read' }),
  })
  if (query.isPending) return <p role="status">{m.loading_business_operations()}</p>
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  const row = query.data.at(0)
  if (!row) return null
  return (
    <section className="grid gap-1" aria-label={m.source_deadline_reminders()}>
      <p>
        {row.source.dueOn} ·{' '}
        {row.enabled ? m.reminder_subscription_active() : m.reminder_subscription_inactive()}
      </p>
      <ReminderActions subject={subject} row={row} />
    </section>
  )
}

/** Recipient-specific subscriptions and committed in-app delivery receipts. */
export function SourceReminderList({
  subject,
  renderSource,
}: {
  subject: string
  renderSource: (row: SourceReminderView) => ReactNode
}) {
  const query = useQuery({
    queryKey: [...scopeKey(subject), 'list'],
    queryFn: () => request({ subject, action: 'list' }),
  })
  return (
    <section className="ui-panel grid gap-3" aria-label={m.source_deadline_reminders()}>
      <h2>{m.source_deadline_reminders()}</h2>
      <p>{m.source_deadline_explanation()}</p>
      {query.isPending && <p role="status">{m.loading_business_operations()}</p>}
      {query.isError && <p role="alert">{failureText(query.error)}</p>}
      {query.isSuccess && !query.data.length && <p>{m.no_source_deadline_reminders()}</p>}
      {query.data?.map((row) => (
        <article key={JSON.stringify(row.target)} className="grid gap-2 border rounded-md p-3">
          <h3>{renderSource(row)}</h3>
          <p>
            {row.source.dueOn} ·{' '}
            {row.delivery
              ? row.delivery.read
                ? m.reminder_delivery_read()
                : m.reminder_delivery_unread()
              : m.reminder_pending_delivery()}
          </p>
          <ReminderActions subject={subject} row={row} />
        </article>
      ))}
    </section>
  )
}

/** Avoid loading per-resource queries until the viewer explicitly opens the control. */
export function SourceReminderDisclosure({
  subject,
  target,
}: {
  subject: string
  target: SourceReminderTarget
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="grid gap-1">
      <Button
        size="sm"
        variant="outline"
        className="w-fit"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {m.source_deadline_reminders()}
      </Button>
      {open && <SourceReminderControl subject={subject} target={target} />}
    </div>
  )
}
