import { Link } from '@tanstack/react-router'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { workforceKeys } from '../workforce-query-keys.model'
import { refreshFamilies } from '../../../query/query-refresh.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { formatDateTime } from '@/interfaces/app/i18n/i18n-formatting.model'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { humanParticipation } from '../../../../../contexts/operations/adapters/inbound/functions/workforce/human/human.functions'
import { humanContract } from '../../../../../contexts/operations/contracts/workforce-human-human.contract'
import type { HumanInput } from '../../../../../contexts/operations/contracts/workforce-human-human.contract'

type Props = {
  subject: string
  ownerId: string
  repositoryId: string
  generation: number
  sessions: Array<{ id: string; checkedInAt: number }>
  movementId?: string
  intent?: 'cancel-movement' | 'movement' | 'break' | 'leave' | 'correction' | 'review'
  onConfirmed?: () => void
}
const time = (value: number) => formatDateTime(value, { dateStyle: 'medium', timeStyle: 'short' })
export function HumanPanel(props: Props) {
  const [expanded, setExpanded] = useState(false)
  if (props.intent) return <Records {...props} />
  return (
    <details onToggle={(e) => setExpanded(e.currentTarget.open)}>
      <summary className="cursor-pointer font-medium">{m.human_title()}</summary>
      {expanded && <Records {...props} />}
    </details>
  )
}

function Records({
  subject,
  ownerId,
  repositoryId,
  generation,
  sessions,
  intent,
  movementId,
  onConfirmed,
}: Props) {
  const scope = {
    ownerId,
    repositoryId,
    expectedSubject: subject,
    expectedOwnerGeneration: generation,
  }
  const client = useQueryClient()
  const queryKey = [
    humanContract.actions.list.operationId,
    subject,
    ownerId,
    repositoryId,
    generation,
  ]
  const query = useQuery({
    queryKey,
    gcTime: 0,
    queryFn: ({ signal }) => humanParticipation({ signal, data: { ...scope, action: 'list' } }),
  })
  const [message, setMessage] = useState('')
  const change = useMutation({
    mutationFn: (data: HumanInput) => humanParticipation({ data }),
    retry: false,
    networkMode: 'always',
    onSuccess: (result) => {
      setMessage(
        result.status === 'ok'
          ? m.human_saved()
          : result.status === 'invalid'
            ? m.human_invalid()
            : result.status === 'conflict'
              ? m.human_conflict()
              : m.human_denied(),
      )
    },
    onError: () => setMessage(m.human_unknown()),
    async onSettled(result) {
      await refreshFamilies(client, [
        queryKey,
        workforceKeys.activeParticipation(subject),
        workforceKeys.time(subject, ownerId),
        workforceKeys.activity(subject, ownerId),
      ])
      if (result?.status === 'ok') onConfirmed?.()
    },
  })
  const data = query.data
  const busy = change.isPending || query.isFetching
  const unresolved = change.isError
  const locked = busy || unresolved
  function submit(input: HumanInput) {
    if (locked) return
    setMessage('')
    change.mutate(input)
  }
  const refresh = (
    <Button
      variant="outline"
      type="button"
      disabled={busy}
      data-operation-id={humanContract.actions.list.operationId}
      onClick={() => void query.refetch()}
    >
      {m.human_refresh()}
    </Button>
  )
  if (query.isPending) return <p role="status">{m.human_loading()}</p>
  if (query.isError || !data || !('rows' in data))
    return (
      <div role="alert">
        {query.isError ? m.human_unknown() : m.human_denied()} {refresh}
      </div>
    )
  if (intent === 'review' && (!data.canManage || !data.organization || data.archived))
    return <p role="alert">{m.human_denied()}</p>
  if (intent === 'cancel-movement') {
    const current = data.rows.find(
      (row) =>
        row.subject === subject &&
        row.id === movementId &&
        row.kind === 'movement' &&
        row.requiresArrival &&
        row.status === 'open',
    )
    return (
      <div className="grid gap-3">
        {current && !data.archived ? (
          <>
            <p>
              {time(current.from)} · {m.move_cancel_notice()}
            </p>
            <Button
              type="button"
              disabled={locked}
              data-operation-id={humanContract.actions.cancelMovement.operationId}
              onClick={() =>
                submit({
                  ...scope,
                  action: 'cancelMovement',
                  targetId: current.id,
                  requestId: crypto.randomUUID(),
                })
              }
            >
              {m.move_cancel_confirm()}
            </Button>
          </>
        ) : (
          <p>{m.move_none()}</p>
        )}
        {unresolved && (
          <Button disabled={busy} onClick={() => change.mutate(change.variables)}>
            {m.replay_operation()}
          </Button>
        )}
        <p role="status">{message}</p>
      </div>
    )
  }
  const rows = data.rows.filter(
    (row) =>
      !intent ||
      (intent === 'review'
        ? row.subject !== subject &&
          row.status === 'pending' &&
          (row.kind === 'leave' || row.kind === 'correction')
        : row.kind === intent && row.subject === subject),
  )
  const names = {
    movement: m.human_movement(),
    break: m.human_break(),
    leave: m.human_leave(),
    correction: m.human_correction(),
  }
  const states = {
    approved: m.human_approved(),
    pending: m.human_pending(),
    rejected: m.human_rejected(),
    cancelled: m.human_cancelled(),
    open: m.human_open(),
    closed: m.human_closed(),
  }
  return (
    <div className="space-y-3 py-3">
      <div className="flex flex-wrap gap-2">
        {refresh}
        {unresolved && (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => change.mutate(change.variables)}
          >
            {m.replay_operation()}
          </Button>
        )}
        {!data.archived &&
          (['movement', 'break'] as const)
            .filter((kind) => !intent || intent === kind)
            .map((kind) => {
              const active = data.rows.find(
                (r) => r.subject === subject && r.kind === kind && r.status === 'open',
              )
              const moving = kind === 'movement'
              if (moving && active?.requiresArrival)
                return (
                  <div key={kind} className="flex gap-3">
                    <Link to="/quick/participation" search={{ action: 'check-in' }}>
                      {m.move_arrive()}
                    </Link>
                    <Link
                      to="/quick/participation"
                      search={{ action: 'cancel-movement', repositoryId }}
                    >
                      {m.move_cancel()}
                    </Link>
                  </div>
                )
              if (moving && !active)
                return (
                  <Link
                    key={kind}
                    to="/quick/participation"
                    search={{
                      action: 'movement',
                      repositoryId,
                    }}
                  >
                    {m.human_start_move()}
                  </Link>
                )
              const start = moving ? 'startMovement' : 'startBreak'
              const end = moving ? 'endMovement' : 'endBreak'
              return (
                <Button
                  key={kind}
                  type="button"
                  disabled={locked}
                  data-operation-id={humanContract.actions[active ? end : start].operationId}
                  onClick={() => {
                    const base = { ...scope, requestId: crypto.randomUUID() }
                    submit(
                      active
                        ? { ...base, action: end, targetId: active.id }
                        : { ...base, action: start },
                    )
                  }}
                >
                  {active
                    ? moving
                      ? m.human_end_move()
                      : m.human_end_break()
                    : moving
                      ? m.human_start_move()
                      : m.human_start_break()}
                </Button>
              )
            })}
      </div>
      {data.organization &&
        !data.archived &&
        (['requestLeave', 'correctParticipation'] as const)
          .filter(
            (action) =>
              !intent ||
              (intent === 'leave'
                ? action === 'requestLeave'
                : intent === 'correction' && action === 'correctParticipation'),
          )
          .map((action) => {
            const leave = action === 'requestLeave'
            const title = leave ? m.human_request_leave() : m.human_request_correction()
            return (
              <details key={action} open={intent ? true : undefined}>
                <summary className="cursor-pointer">{title}</summary>
                <form
                  className="grid gap-2 py-2 sm:grid-cols-2"
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (locked) return
                    const form = e.currentTarget
                    const fields = new FormData(form)
                    const from = Date.parse(formText(fields.get('from')))
                    const until = Date.parse(formText(fields.get('until')))
                    const reason = formText(fields.get('reason')).trim()
                    const sessionId = formText(fields.get('sessionId') ?? '')
                    if (
                      !reason ||
                      !Number.isFinite(from) ||
                      !Number.isFinite(until) ||
                      from >= until
                    ) {
                      setMessage(m.human_invalid())
                      return
                    }
                    const base = { ...scope, requestId: crypto.randomUUID(), from, until, reason }
                    change.mutate(
                      leave
                        ? { ...base, action }
                        : { ...base, action, ...(sessionId && { sessionId }) },
                      {
                        onSuccess: (r) => {
                          if (r.status === 'ok') form.reset()
                        },
                      },
                    )
                  }}
                >
                  <label>
                    {m.human_from()}
                    <Input required type="datetime-local" name="from" />
                  </label>
                  <label>
                    {m.human_until()}
                    <Input required type="datetime-local" name="until" />
                  </label>
                  <label>
                    {m.human_reason()}
                    <Input required name="reason" maxLength={500} />
                  </label>
                  {!leave && (
                    <label>
                      {m.human_session()}
                      <select className="block w-full rounded border p-2" name="sessionId">
                        <option value="">{m.human_manual()}</option>
                        {sessions.map((s) => (
                          <option key={s.id} value={s.id}>
                            {time(s.checkedInAt)}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <Button
                    disabled={locked}
                    type="submit"
                    data-operation-id={humanContract.actions[action].operationId}
                  >
                    {title}
                  </Button>
                </form>
              </details>
            )
          })}
      {intent && !data.organization && (intent === 'leave' || intent === 'correction') && (
        <p role="alert">{m.human_denied()}</p>
      )}
      <p role="status">{message}</p>
      {!rows.length && <p>{m.human_empty()}</p>}
      <ul className="divide-y">
        {rows.map((row) => {
          const self = row.subject === subject
          const leave = row.kind === 'leave'
          const options = self
            ? ([leave ? 'cancelLeave' : 'cancelCorrection'] as const)
            : data.canManage
              ? ([
                  leave ? 'approveLeave' : 'approveCorrection',
                  leave ? 'rejectLeave' : 'rejectCorrection',
                ] as const)
              : []
          return (
            <li key={row.id} className="space-y-1 py-2">
              <strong>
                {names[row.kind]} · {states[row.status]}
              </strong>
              <p className="break-all text-sm">
                {row.subject} · {time(row.from)}{' '}
                {row.until !== undefined && ' – ' + time(row.until)}
              </p>
              {row.reason && <p className="break-words">{row.reason}</p>}
              {row.sessionId && <p className="break-all text-xs">{row.sessionId}</p>}
              {row.decidedBy && row.decidedAt !== undefined && (
                <p>
                  {row.decidedBy} · {time(row.decidedAt)}
                </p>
              )}
              {!data.archived &&
                row.status === 'pending' &&
                options.map((action) => (
                  <Button
                    type="button"
                    className="mr-2"
                    variant="outline"
                    key={action}
                    data-operation-id={humanContract.actions[action].operationId}
                    disabled={locked}
                    onClick={() =>
                      submit({
                        ...scope,
                        action,
                        targetId: row.id,
                        requestId: crypto.randomUUID(),
                      })
                    }
                  >
                    {self
                      ? m.human_cancel()
                      : action.startsWith('approve')
                        ? m.human_approve()
                        : m.human_reject()}
                  </Button>
                ))}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
