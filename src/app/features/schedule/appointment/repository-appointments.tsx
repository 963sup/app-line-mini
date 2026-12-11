import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as v from 'valibot'
import { contract } from '../../../../contexts/schedule/contracts/operations/appointment/appointment.contract'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import { failureText } from '../../../feedback/failure-text'

type Command = v.InferOutput<typeof contract.input>
type Write = Exclude<Command, { action: 'read' }>
type Scope = Pick<Command, 'ownerId' | 'repositoryId'> & { subject: string }

async function operate(command: Command, signal?: AbortSignal) {
  const response = await fetch(contract.http.path, {
    method: contract.http.method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(v.parse(contract.input, command)),
    signal,
  })
  const result = v.safeParse(contract.output, await response.json())
  if (!result.success) throw response
  if (result.output.status !== 'ok') throw result.output
  if (!response.ok || !result.output.record) throw response
  return result.output.record
}

function readKey(scope: Scope, id: string) {
  return ['schedule', 'appointment', scope.subject, scope.ownerId, scope.repositoryId, id] as const
}

/** Uses the formal appointment contract, with a separate resource ID from calendar entries. */
export function RepositoryAppointments({
  scope,
  initialId = '',
}: {
  scope: Scope
  initialId?: string
}) {
  const client = useQueryClient()
  const { ownerId, repositoryId } = scope
  const [id, setId] = useState(initialId)
  const [draftId, setDraftId] = useState<string>()
  const [editing, setEditing] = useState<Awaited<ReturnType<typeof operate>>>()
  const target = { ownerId, repositoryId, id, expectedSubject: scope.subject }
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
      write.mutate({ ...target, action: 'reschedule', version: editing.version, startsAt, endsAt })
  }

  return (
    <section aria-label="正式行程" className="grid gap-3 border-t pt-4">
      <h2>正式行程</h2>
      <form onSubmit={lookup} key={id} className="flex flex-wrap items-end gap-2">
        <label>
          正式行程 ID
          <Input name="appointmentId" required defaultValue={id} maxLength={128} />
        </label>
        <Button type="submit" variant="outline" disabled={write.isPending}>
          查閱正式行程
        </Button>
      </form>
      {read.isLoading && <p role="status">載入正式行程…</p>}
      {read.isError && <p role="alert">{failureText(read.error)}</p>}
      {write.isError && <p role="alert">{failureText(write.error)}。可重新查閱目前版本。</p>}
      {record && !read.isError && (
        <dl className="grid gap-1">
          <dt>行程</dt>
          <dd>{record.title}</dd>
          <dt>開始（UTC）</dt>
          <dd>{new Date(record.startsAt).toISOString()}</dd>
          <dt>結束（UTC）</dt>
          <dd>{new Date(record.endsAt).toISOString()}</dd>
          <dt>狀態</dt>
          <dd>{record.state === 'scheduled' ? '已安排' : '已取消'}</dd>
          <dt>版本</dt>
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
            安排正式行程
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
                改期
              </Button>
              <Button
                variant="outline"
                disabled={write.isPending}
                onClick={() => {
                  write.mutate({ ...target, action: 'cancel', version: record.version })
                }}
              >
                取消正式行程
              </Button>
            </>
          )}
        </div>
      )}
      {(draftId || editing) && (
        <form onSubmit={submit} className="grid gap-2">
          {draftId && (
            <label>
              行程標題
              <Input name="title" required maxLength={512} />
            </label>
          )}
          <label>
            開始（UTC）
            <Input
              name="startsAt"
              required
              pattern=".+Z"
              placeholder="2027-01-01T23:30:00Z"
              defaultValue={editing ? new Date(editing.startsAt).toISOString() : undefined}
            />
          </label>
          <label>
            結束（UTC）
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
              儲存正式行程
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
              關閉表單
            </Button>
          </div>
        </form>
      )}
    </section>
  )
}
