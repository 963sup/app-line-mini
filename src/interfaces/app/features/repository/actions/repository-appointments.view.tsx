import { useState } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { formatDateTime } from '@/interfaces/app/i18n/i18n-formatting.model'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { useQueryClient } from '@tanstack/react-query'
import { failureText } from '../../../feedback/feedback-failure-text.model'
import { refreshFamilies } from '../../../query/query-refresh.model'
import { useRepository } from '../repository-use-repository.model'
import { run } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/actions/appointment.functions'
import { appointmentContract } from '../../../../../contexts/collaboration/contracts/repository-actions-appointment.contract'
import type { AppointmentInput } from '../../../../../contexts/collaboration/contracts/repository-actions-appointment.contract'

type Scope = Pick<AppointmentInput, 'subject' | 'ownerId' | 'repositoryId'>
type Command = Exclude<AppointmentInput, { action: 'list' }>
export function Appointments({ scope }: { scope: Scope }) {
  return <AppointmentForm key={JSON.stringify(scope)} scope={scope} />
}
function AppointmentForm({ scope }: { scope: Scope }) {
  const [cursor, setCursor] = useState<string>()
  const [draft, setDraft] = useState(0)
  const client = useQueryClient()
  const { sources, useView, useCommand } = useRepository()
  const prefix = [
    ...sources.actions(scope.subject, scope.ownerId),
    scope.repositoryId,
    'appointments',
  ]
  const list = useView('workflow', {
    queryKey: [...prefix, cursor],
    queryFn: async ({ signal }) => {
      const result = await run({ signal, data: { ...scope, action: 'list', cursor } })
      if (result.status !== 'ok' || !('rows' in result)) throw result
      return result
    },
  })
  const change = useCommand('appointment.change', {
    mutationFn: async (data: Command) => {
      const result = await run({ data })
      if (result.status !== 'ok') return result
      if (!('row' in result)) throw Error('Missing appointment receipt')
      return result
    },
    onSuccess: (result, input) => {
      if (result.status === 'ok' && input.action === 'create') {
        setDraft((n) => n + 1)
        setCursor(undefined)
      }
    },
    onSettled: () => refreshFamilies(client, [prefix]),
  })
  if (list.isPending) return <p role="status">{m.loading()}</p>
  if (list.isError)
    return (
      <p role="alert">
        {failureText(list.error)} <Button onClick={() => void list.refetch()}>{m.retry()}</Button>
      </p>
    )
  const busy = change.isPending || list.isFetching
  const locked = busy || change.isError
  const state = {
    pending: m.appointment_pending,
    succeeded: m.appointment_succeeded,
    rejected: m.appointment_rejected,
    cancelled: m.workflow_cancelled,
  }
  return (
    <section className="grid gap-4">
      <p className="text-sm">{m.appointment_cadence()}</p>
      {list.data.canWrite && (
        <form
          key={draft}
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            if (locked) return
            const fields = new FormData(event.currentTarget)
            const title = formText(fields.get('title')).trim()
            const scheduledAt = Date.parse(formText(fields.get('at')))
            if (!title || !Number.isFinite(scheduledAt)) return
            change.mutate({
              ...scope,
              action: 'create',
              expectedOwnerGeneration: list.data.ownerGeneration,
              requestId: crypto.randomUUID(),
              operation: 'project.task.create',
              title,
              scheduledAt,
            })
          }}
        >
          <h2 className="font-semibold">{m.create_task()}</h2>
          <label>
            {m.name()}
            <Input name="title" required maxLength={512} disabled={locked} />
          </label>
          <label>
            {m.appointment_time()}
            <Input type="datetime-local" name="at" required disabled={locked} />
          </label>
          <Button
            type="submit"
            disabled={locked}
            data-operation-id={appointmentContract.actions.create.operationId}
          >
            {m.appointment_submit()}
          </Button>
        </form>
      )}
      {change.isError && (
        <div role="alert">
          {failureText(change.error)}{' '}
          <Button type="button" disabled={busy} onClick={() => change.mutate(change.variables)}>
            {m.replay_operation()}
          </Button>
        </div>
      )}
      {change.data &&
        (change.data.status === 'ok' ? (
          <p role="status">
            {'row' in change.data && state[change.data.row.status]()} ·{' '}
            {'row' in change.data && change.data.row.title}
          </p>
        ) : (
          <p role="alert">{failureText(change.data)}</p>
        ))}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={busy} onClick={() => void list.refetch()}>
          {m.human_refresh()}
        </Button>
        {cursor && (
          <Button variant="outline" disabled={locked} onClick={() => setCursor(undefined)}>
            {m.appointment_first_page()}
          </Button>
        )}
      </div>
      {!list.data.rows.length && <p>{m.human_empty()}</p>}
      <ul className="divide-y">
        {list.data.rows.map((row) => (
          <li key={row.id} className="grid gap-1 py-2">
            <strong>{row.title}</strong>
            <span>
              {m.create_task()} · {state[row.status]()}
            </span>
            <span>
              {m.appointment_time()} · {formatDateTime(row.scheduledAt)}
            </span>
            {row.finishedAt !== undefined && (
              <span>
                {m.appointment_finished_at()} · {formatDateTime(row.finishedAt)}
              </span>
            )}
            {row.result && row.result !== 'ok' && (
              <span>{failureText({ status: row.result })}</span>
            )}
            {row.status === 'pending' && (
              <Button
                type="button"
                variant="outline"
                disabled={locked}
                data-operation-id={appointmentContract.actions.cancel.operationId}
                onClick={() =>
                  change.mutate({
                    ...scope,
                    action: 'cancel',
                    expectedOwnerGeneration: list.data.ownerGeneration,
                    id: row.id,
                  })
                }
              >
                {m.appointment_cancel()}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {list.data.nextCursor && (
        <Button
          variant="outline"
          disabled={locked}
          onClick={() => setCursor(list.data.nextCursor ?? undefined)}
        >
          {m.appointment_next_page()}
        </Button>
      )}
    </section>
  )
}
