import * as m from '@/app/i18n/generated/messages.js'
import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as v from 'valibot'
import { contract } from '../../../../contexts/schedule/contracts/operations/appointment/appointment.contract'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import { failureText } from '../../../feedback/failure-text'

type InputCommand = v.InferOutput<typeof contract.input>
type Command = Exclude<InputCommand, { action: 'agenda' | 'list' }>
type Write = Exclude<Command, { action: 'read' }>
type Scope = Pick<Command, 'ownerId' | 'repositoryId'> & { subject: string }

async function requestAppointment(command: InputCommand, signal?: AbortSignal) {
  const response = await fetch(contract.http.path, {
    method: contract.http.method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(v.parse(contract.input, command)),
    signal,
  })
  const result = v.safeParse(contract.outputFor(command), await response.json())
  if (!result.success) throw response
  if (result.output.status !== 'ok') throw result.output
  if (!response.ok) throw response
  return result.output
}

async function operate(command: Command, signal?: AbortSignal) {
  const output = await requestAppointment(command, signal)
  if (!('record' in output) || !output.record) throw new Error('Missing appointment')
  return output.record
}

function readKey(scope: Scope, id: string) {
  return ['schedule', 'appointment', scope.subject, scope.ownerId, scope.repositoryId, id] as const
}

/** Uses the same appointment contract for the User and Repository entry points. */
export function Appointments({ scope, initialId = '' }: { scope: Scope; initialId?: string }) {
  const client = useQueryClient()
  const { ownerId, repositoryId } = scope
  const personal = repositoryId === undefined
  const listKey = ['schedule', 'appointments', scope.subject] as const
  const [id, setId] = useState(initialId)
  const [draftId, setDraftId] = useState<string>()
  const [editing, setEditing] = useState<Awaited<ReturnType<typeof operate>>>()
  const target = { ownerId, repositoryId, id, expectedSubject: scope.subject }
  const list = useQuery({
    queryKey: listKey,
    enabled: personal,
    queryFn: async ({ signal }) => {
      const output = await requestAppointment(
        { action: 'list', expectedSubject: scope.subject },
        signal,
      )
      if (!('appointments' in output)) throw new Error('Missing appointment list')
      return output.appointments
    },
  })
  const read = useQuery({
    queryKey: readKey(scope, id),
    queryFn: ({ signal }) => operate({ ...target, action: 'read' }, signal),
    enabled: !!id,
    retry: false,
  })
  const write = useMutation({
    mutationFn: (command: Write) => operate(command),
    onSuccess: async (record, command) => {
      const key = readKey(scope, command.id)
      await client.cancelQueries({ queryKey: key })
      client.setQueryData(key, record)
      setId(command.id)
      setDraftId(undefined)
      setEditing(undefined)
      if (personal) await client.invalidateQueries({ queryKey: listKey })
    },
  })
  const record = read.data

  function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    write.reset()
    setDraftId(undefined)
    setEditing(undefined)
    const next = String(new FormData(event.currentTarget).get('appointmentId')).trim()
    if (next === id) void read.refetch()
    else setId(next)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const startsAt = Date.parse(String(fields.get('startsAt')))
    const endsAt = Date.parse(String(fields.get('endsAt')))
    if (draftId)
      write.mutate({
        ...target,
        id: draftId,
        action: 'schedule',
        title: String(fields.get('title')),
        startsAt,
        endsAt,
      })
    else if (editing)
      write.mutate({
        ...target,
        action: 'reschedule',
        version: editing.version,
        title: personal ? String(fields.get('title')) : undefined,
        startsAt,
        endsAt,
      })
  }

  return (
    <section
      aria-label={personal ? m.personal_schedule() : m.official_schedule()}
      className="grid gap-3 border-t pt-4"
    >
      <h2>{personal ? m.personal_schedule() : m.official_schedule()}</h2>
      {personal ? (
        <>
          {list.isPending && <p role="status">{m.loading_personal_schedules()}</p>}
          {list.isError && <p role="alert">{failureText(list.error)}</p>}
          {list.data?.length === 0 && <p>{m.no_schedules()}</p>}
          <ul className="grid gap-1">
            {list.data?.map((entry) => (
              <li key={entry.id}>
                <Button
                  variant="ghost"
                  aria-pressed={id === entry.id}
                  disabled={write.isPending}
                  onClick={() => {
                    write.reset()
                    setDraftId(undefined)
                    setEditing(undefined)
                    setId(entry.id)
                    if (id === entry.id) void read.refetch()
                  }}
                >
                  {entry.title}
                  {entry.state === 'cancelled' ? m.canceled_parenthetical() : ''}
                </Button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <form onSubmit={lookup} key={id} className="flex flex-wrap items-end gap-2">
          <label>
            {m.official_schedule_id()}
            <Input name="appointmentId" required defaultValue={id} maxLength={128} />
          </label>
          <Button type="submit" variant="outline" disabled={write.isPending}>
            {m.view_official_schedule()}
          </Button>
        </form>
      )}
      {read.isLoading && <p role="status">{m.loading_official_schedule()}</p>}
      {read.isError && <p role="alert">{failureText(read.error)}</p>}
      {write.isError && (
        <p role="alert">{m.appointment_reread_error({ error: failureText(write.error) })}</p>
      )}
      {record && !read.isError && (
        <dl className="grid gap-1">
          <dt>{m.schedule()}</dt>
          <dd>{record.title}</dd>
          <dt>{m.start_utc()}</dt>
          <dd>{new Date(record.startsAt).toISOString()}</dd>
          <dt>{m.end_utc()}</dt>
          <dd>{new Date(record.endsAt).toISOString()}</dd>
          <dt>{m.status()}</dt>
          <dd>{record.state === 'scheduled' ? m.scheduled() : m.canceled()}</dd>
          <dt>{m.version()}</dt>
          <dd>{record.version}</dd>
        </dl>
      )}
      {!draftId && !editing && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={write.isPending}
            onClick={() => {
              write.reset()
              setDraftId(crypto.randomUUID())
            }}
          >
            {m.arrange_official_schedule()}
          </Button>
          {!read.isError && record?.state === 'scheduled' && (
            <>
              <Button
                variant="outline"
                disabled={write.isPending}
                onClick={() => {
                  write.reset()
                  setEditing(record)
                }}
              >
                {personal ? m.edit_schedule() : m.reschedule()}
              </Button>
              <Button
                variant="outline"
                disabled={write.isPending}
                onClick={() => {
                  write.mutate({ ...target, action: 'cancel', version: record.version })
                }}
              >
                {m.cancel_official_schedule()}
              </Button>
            </>
          )}
        </div>
      )}
      {(draftId || editing) && (
        <form onSubmit={submit} className="grid gap-2">
          {(draftId || personal) && (
            <label>
              {m.schedule_title()}
              <Input name="title" required maxLength={512} defaultValue={editing?.title} />
            </label>
          )}
          <label>
            {m.start_utc()}
            <Input
              name="startsAt"
              required
              pattern=".+Z"
              placeholder="2027-01-01T23:30:00Z"
              defaultValue={editing ? new Date(editing.startsAt).toISOString() : undefined}
            />
          </label>
          <label>
            {m.end_utc()}
            <Input
              name="endsAt"
              required
              pattern=".+Z"
              placeholder="2027-01-02T00:30:00Z"
              defaultValue={editing ? new Date(editing.endsAt).toISOString() : undefined}
            />
          </label>
          <div className="flex gap-2">
            <Button type="submit" disabled={write.isPending}>
              {m.save_official_schedule()}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={write.isPending}
              onClick={() => {
                write.reset()
                setDraftId(undefined)
                setEditing(undefined)
              }}
            >
              {m.close_form()}
            </Button>
          </div>
        </form>
      )}
    </section>
  )
}

export function AppointmentAgenda({ scope }: { scope: Scope & { repositoryId: string } }) {
  const [draft, setDraft] = useState('')
  const [ids, setIds] = useState<string[]>([])
  const query = useQuery({
    queryKey: ['schedule', 'appointment-agenda', scope, ids],
    enabled: ids.length > 0,
    retry: false,
    queryFn: ({ signal }) =>
      requestAppointment(
        {
          action: 'agenda',
          expectedSubject: scope.subject,
          references: ids.map((id) => ({
            id,
            ownerId: scope.ownerId,
            repositoryId: scope.repositoryId,
          })),
        },
        signal,
      ),
  })
  const entries = query.data && !query.isError && 'entries' in query.data ? query.data.entries : []
  return (
    <section className="grid gap-2" aria-label={m.official_schedule_summary()}>
      <form
        className="grid gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          const next = [...new Set(draft.split(/[,\s]+/).filter(Boolean))]
          if (next.length <= 30) setIds(next)
        }}
      >
        <label>
          {m.schedule_ids()}
          <Input value={draft} onChange={(event) => setDraft(event.target.value)} required />
        </label>
        <Button
          type="submit"
          disabled={query.isFetching || draft.split(/[,\s]+/).filter(Boolean).length > 30}
        >
          {m.view_schedule_summary()}
        </Button>
      </form>
      {ids.length > 0 && (
        <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>
          {m.reload_summary()}
        </Button>
      )}
      {query.isError && <p role="alert">{failureText(query.error)}</p>}
      {query.isSuccess && !entries.length && <p>{m.no_accessible_schedules()}</p>}
      {entries.map(({ record }) => (
        <article key={record.id}>
          <h4>{record.title}</h4>
          <p>
            {new Date(record.startsAt).toISOString()} – {new Date(record.endsAt).toISOString()}
          </p>
          <p>
            {record.state}
            {m.version_suffix({ version: record.version })}
          </p>
        </article>
      ))}
    </section>
  )
}
