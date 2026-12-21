import { refreshSources } from '../../../query/query-refresh.model'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import { useState } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { failureText } from '../../../feedback/feedback-failure-text.model'
import { groupKeys, groupMutationPolicy, groupRequest } from './interaction-group-request.model'
import { canAdvanceWork } from '../../../../../contexts/communication/contracts/channel-client.api'
import { LineGroupNotifications } from '../interaction-public.entry'
import type {
  GroupWork,
  WorkChange,
} from '../../../../../contexts/communication/contracts/channel-client.api'
import type { ResourceScope } from '../../../../../contexts/governance/contracts/iam-client.api'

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
/** Keep only the chosen identity. All displayed resource facts come from the latest authorized list. */
export default function LineWork(props: Props) {
  const { action, subject, groupId } = props
  const [choice, select] = useState<ResourceScope>()
  const work = action !== 'bindings' && action !== 'unbind'
  const list = useQuery({
    queryKey: [...groupKeys.resources(subject, groupId), action],
    queryFn: async ({ signal }): Promise<{ rows: Array<Row> }> =>
      (await groupRequest(subject, { action: 'group-resources', groupId, work }, signal)).json(),
  })
  if (list.isError) return <p role="alert">{failureText(list.error)}</p>
  if (list.isPending || list.isPlaceholderData) return <p>{m.loading_accounts()}</p>
  const selected = list.data.rows.find(
    ({ resource, active }) =>
      resource.kind === choice?.kind && resource.id === choice.id && (!work || active),
  )
  return (
    <section className="grid gap-4 mx-auto max-w-lg ui-panel-spacious">
      <h1 className="font-semibold">{labels[action]()}</h1>
      {!selected ? (
        list.data.rows.length ? (
          list.data.rows.map((row) => (
            <Button
              variant="outline"
              key={JSON.stringify(row.resource)}
              onClick={() => select(row.resource)}
              disabled={!row.active && work}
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
  const client = useQueryClient()
  const queryKey = groupKeys.work(subject, groupId, resource)
  const input = { action: 'group-work', resource, groupId } as const
  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }): Promise<{ revision: string; work: GroupWork | null }> =>
      (await groupRequest(subject, input, signal)).json(),
  })
  const save = useMutation({
    ...groupMutationPolicy,
    mutationFn: (change: WorkChange) => groupRequest(subject, { ...input, change }),
    onSettled: () => refreshSources(client, [queryKey]),
  })
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  if (query.isPending || query.isPlaceholderData) return <p>{m.loading_accounts()}</p>
  const { work, revision } = query.data
  const step =
    action === 'report' || action === 'deliver' || action === 'check' || action === 'accept'
      ? action
      : undefined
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
      {step && canAdvanceWork(work ?? undefined, step) ? (
        <form
          key={JSON.stringify([revision, work?.version ?? 0])}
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
          {canAdvanceWork(work ?? undefined, 'return') && (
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
