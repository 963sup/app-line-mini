import { useMutation, useQuery } from '@tanstack/react-query'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import { useState } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { failureText } from '../../feedback/feedback-failure-text.model'
import { LineGroupNotifications } from '../../features/interaction/interaction-public.entry'
import type {
  GroupWork,
  WorkChange,
} from '../../../../contexts/communication/contracts/channel-client.api'
import type { ResourceScope } from '../../../../contexts/governance/contracts/iam-client.api'

const labels = {
  bindings: m.line_bindings,
  unbind: m.line_unbind,
  progress: m.line_progress,
  report: m.line_report,
  deliver: m.line_deliver,
  check: m.line_check,
  accept: m.line_accept,
}
const stages = {
  reported: m.line_reported,
  delivered: m.line_delivered,
  checked: m.line_checked,
  accepted: m.line_accepted,
}
type Row = { resource: ResourceScope; name: string; active: boolean }
type Props = { action: keyof typeof labels; subject: string; groupId: string }
async function request(props: Props, input: object) {
  const response = await fetch('/api/line/group-notifications', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...input, groupId: props.groupId, expectedSubject: props.subject }),
  })
  if (!response.ok) throw response
  return response
}
export default function LineWork(props: Props) {
  const { action, subject, groupId } = props
  const [selected, select] = useState<Row>()
  const list = useQuery({
    queryKey: ['line.resources', subject, groupId, action],
    queryFn: async (): Promise<{ rows: Array<Row> }> =>
      (
        await request(props, {
          action: 'group-resources',
          work: action !== 'bindings' && action !== 'unbind',
        })
      ).json(),
  })
  if (list.isError) return <p role="alert">{failureText(list.error)}</p>
  if (list.isPending || list.isPlaceholderData) return <p>{m.loading_accounts()}</p>
  return (
    <section className="grid gap-4 mx-auto max-w-lg ui-panel-spacious">
      <h1 className="font-semibold">{labels[action]()}</h1>
      {!selected ? (
        list.data.rows.length ? (
          list.data.rows.map((row) => (
            <Button
              variant="outline"
              key={JSON.stringify(row.resource)}
              onClick={() => select(row)}
              disabled={!row.active && action !== 'bindings' && action !== 'unbind'}
            >
              {row.resource.kind === 'Project' ? m.project() : m.repositories()} · {row.name} ·{' '}
              {row.resource.id.slice(-6)}
            </Button>
          ))
        ) : (
          <p>{m.not_bound()}</p>
        )
      ) : (
        <>
          <Button
            variant="outline"
            onClick={() => {
              select(undefined)
              void list.refetch()
            }}
          >
            {m.back()}
          </Button>
          <h2>{selected.name}</h2>
          {action === 'bindings' || action === 'unbind' ? (
            <LineGroupNotifications
              subject={subject}
              resource={selected.resource}
              initialGroupId={groupId}
            />
          ) : (
            <RecordForm {...props} resource={selected.resource} />
          )}
        </>
      )}
    </section>
  )
}
function RecordForm(props: Props & { resource: ResourceScope }) {
  const { resource, action, subject, groupId } = props
  const query = useQuery({
    queryKey: ['line.work', subject, groupId, resource],
    queryFn: async (): Promise<{ revision: string; work: GroupWork | null }> =>
      (await request(props, { action: 'group-work', resource })).json(),
  })
  const save = useMutation({
    mutationFn: (change: WorkChange) => request(props, { action: 'group-work', resource, change }),
    onSettled: () => query.refetch(),
  })
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  if (query.isPending || query.isPlaceholderData) return <p>{m.loading_accounts()}</p>
  const { work, revision } = query.data
  const step =
    action === 'report' || action === 'deliver' || action === 'check' || action === 'accept'
      ? action
      : undefined
  const allowed =
    step === 'report'
      ? !work || work.stage === 'accepted' || work.stage === 'reported'
      : step === 'deliver'
        ? work?.stage === 'reported' && work.percent === 100
        : step === 'check'
          ? work?.stage === 'delivered'
          : step === 'accept' && work?.stage === 'checked'
  return (
    <>
      {work ? (
        <article>
          <strong>
            {stages[work.stage]()} · {work.percent}%
          </strong>
          <p className="break-words">{work.note}</p>
          <time>{new Date(work.updatedAt).toLocaleString()}</time>
        </article>
      ) : (
        <p>{m.line_empty_work()}</p>
      )}
      {save.isError && <p role="alert">{failureText(save.error)}</p>}
      {step && allowed ? (
        <form
          key={work?.version ?? 0}
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            const data = new FormData(e.currentTarget, e.nativeEvent.submitter)
            save.mutate({
              step: data.get('return') ? 'return' : step,
              revision,
              version: work?.version ?? 0,
              note: formText(data.get('note')),
              ...(step === 'report' && { percent: Number(data.get('percent')) }),
            })
          }}
        >
          {step === 'report' && (
            <label>
              {m.line_percent()}
              <Input type="number" name="percent" min={0} max={100} required />
            </label>
          )}
          <label>
            {m.line_note()}
            <Input name="note" required maxLength={1000} />
          </label>
          <Button type="submit" disabled={save.isPending || query.isFetching}>
            {labels[step]()}
          </Button>
          {(step === 'check' || step === 'accept') && (
            <Button
              type="submit"
              variant="outline"
              name="return"
              value="yes"
              disabled={save.isPending || query.isFetching}
            >
              {m.line_return()}
            </Button>
          )}
        </form>
      ) : (
        step && !save.isSuccess && <p>{m.line_blocked()}</p>
      )}
    </>
  )
}
