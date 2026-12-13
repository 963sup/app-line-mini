import * as m from '@/app/i18n/generated/messages.js'
import { Suspense, useState, type FormEvent, type ReactNode } from 'react'
import {
  infiniteQueryOptions,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { failureText } from '../../../feedback/failure-text'
import { run } from '../../../../routes/functions/schedule/calendar-entry/calendar-entry.functions'
import type { CalendarEntryOperation } from '../../../../contexts/schedule/contracts/operations/calendar-entry/calendar-entry.contract'
import { calendarEntryOperations } from './calendar-entry-operations'

type Scope = { subject: string; ownerId: string; repositoryId: string }
type Kind = 'event' | 'reminder'
type Action = CalendarEntryOperation['action']
type Write = Exclude<CalendarEntryOperation, { action: 'list' }>
type Entry = { id: string; title: string; date: string | null; completed: boolean }

export const repositoryCalendarEntriesKey = (subject: string) =>
  ['schedule.calendar-entry.list', subject] as const

function calendarOptions(scope: Scope, kind: Kind) {
  return infiniteQueryOptions({
    queryKey: [...repositoryCalendarEntriesKey(scope.subject), scope, kind] as const,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) => {
      const result = await run({
        data: { ...scope, kind, action: 'list', cursor: pageParam ?? undefined },
        signal,
      })
      if (result.status !== 'ok' || !('rows' in result)) throw result
      return result
    },
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  })
}

export function RepositoryCalendarEntries({
  scope,
  kind,
  operation,
  onChanged,
}: {
  scope: Scope
  kind: Kind
  operation?: Action
  onChanged?(): Promise<void>
}) {
  const client = useQueryClient()
  const query = useInfiniteQuery(calendarOptions(scope, kind))
  const [draft, setDraft] = useState<{ id: string; current?: Entry }>()
  const change = useMutation({
    mutationFn: async (data: Write) => {
      const result = await run({ data })
      if (result.status !== 'ok') throw result
      return data.action
    },
    onSuccess: () => setDraft(undefined),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: repositoryCalendarEntriesKey(scope.subject) }),
        onChanged?.(),
      ]),
  })
  const canWrite = query.data?.pages[0]?.canWrite
  const rows = query.data?.pages.flatMap((page) => page.rows) ?? []
  const label = kind === 'event' ? '日期行程' : '提醒'
  const show = (action: Action) => operation === undefined || operation === action
  const outcomes = { create: '已建立', reschedule: '已改期', cancel: '已取消', complete: '已完成' }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft || change.isPending) return
    const fields = new FormData(event.currentTarget)
    const target = {
      ...scope,
      kind,
      id: draft.id,
      title: String(fields.get('title')).trim(),
      date: String(fields.get('date') ?? '') || null,
    }
    change.mutate(
      draft.current
        ? {
            ...target,
            action: 'reschedule',
            expectedTitle: draft.current.title,
            expectedDate: draft.current.date,
          }
        : { ...target, action: 'create' },
    )
  }

  return (
    <section aria-label={m.calendar_operation_named({ label })} className="grid gap-2">
      <h3>
        {label}
        {m.list()}
      </h3>
      {query.isPending && (
        <p role="status">
          {m.load()}
          {label}…
        </p>
      )}
      {operation === 'list' && query.isSuccess && rows.length === 0 && (
        <p role="status">{m.no_named_items({ label })}</p>
      )}
      {query.isError && <p role="alert">{failureText(query.error)}</p>}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
      {operation && change.isSuccess && <p role="status">{outcomes[change.data]}</p>}
      {operation && operation !== 'list' && canWrite === false && (
        <p role="status">{m.repository_operation_unavailable()}</p>
      )}
      {show('create') && canWrite && !draft && (
        <Button variant="outline" onClick={() => setDraft({ id: crypto.randomUUID() })}>
          {m.create()}
          {label}
        </Button>
      )}
      {canWrite && draft && (
        <form
          key={draft.id}
          className="grid gap-3"
          aria-label={m.calendar_form_named({ label })}
          onSubmit={save}
        >
          <label>
            {m.name()}{' '}
            <Input name="title" required maxLength={512} defaultValue={draft.current?.title} />
          </label>
          <label>
            {m.date()}{' '}
            <Input
              name="date"
              type="date"
              required={kind === 'reminder'}
              defaultValue={draft.current?.date ?? ''}
            />
          </label>
          <div className="flex gap-2">
            <Button type="submit" disabled={change.isPending}>
              {draft.current ? m.reschedule() : m.create()}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={change.isPending}
              onClick={() => setDraft(undefined)}
            >
              {m.back()}
            </Button>
          </div>
        </form>
      )}
      {operation !== 'create' && (
        <ul className="resource-list">
          {rows.map((row) => (
            <li key={row.id} className="resource-list-row">
              <strong>{row.title}</strong>
              <span>{row.date ?? m.date_undecided()}</span>
              {row.completed && <span>{m.resolved()}</span>}
              {canWrite && !row.completed && (
                <div className="flex flex-wrap gap-2">
                  {show('reschedule') && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!!draft || change.isPending}
                      onClick={() => setDraft({ id: row.id, current: row })}
                    >
                      {m.edit()}
                    </Button>
                  )}
                  {show('cancel') && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={change.isPending}
                      onClick={() =>
                        change.mutate({ ...scope, kind, id: row.id, action: 'cancel' })
                      }
                    >
                      {m.cancel_schedule()}
                    </Button>
                  )}
                  {kind === 'reminder' && show('complete') && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={change.isPending}
                      onClick={() =>
                        change.mutate({
                          ...scope,
                          kind: 'reminder',
                          id: row.id,
                          action: 'complete',
                        })
                      }
                    >
                      {m.close_issue()}
                    </Button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {operation !== 'create' && query.hasNextPage && (
        <Button
          variant="outline"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {m.load_more()}
        </Button>
      )}
    </section>
  )
}

const operationLabels = {
  get list() {
    return m.view()
  },
  get create() {
    return m.create()
  },
  get reschedule() {
    return m.reschedule()
  },
  get cancel() {
    return m.cancel()
  },
  get complete() {
    return m.issue_completed()
  },
} satisfies Record<Action, string>

/** Mounts only the selected source operation and keeps resource selection with the caller. */
export function CalendarEntryOperationPicker({
  kind,
  render,
}: {
  kind: Kind
  render(operation: Action): ReactNode
}) {
  const [selected, setSelected] = useState<Action>()
  const operations = calendarEntryOperations[kind]
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-1" role="group" aria-label={m.calendar_operations()}>
        {(Object.keys(operations) as Action[]).map((action) => {
          const id =
            action === 'complete' ? calendarEntryOperations.reminder.complete : operations[action]
          return (
            <Button
              key={id}
              data-operation-id={id}
              type="button"
              variant="outline"
              aria-pressed={selected === action}
              onClick={() => setSelected(selected === action ? undefined : action)}
            >
              {operationLabels[action]}
            </Button>
          )
        })}
      </div>
      {selected && (
        <Suspense key={selected} fallback={<p role="status">{m.loading_source_operation()}</p>}>
          {render(selected)}
        </Suspense>
      )}
    </div>
  )
}
