import { refreshFamilies } from '../../../query/query-refresh.model'
import { useRepository } from '../repository-use-repository.model'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import * as msg from '@/interfaces/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { refreshIssueViews } from '../issue/repository-refresh-issue.model'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'
import { queryOptions, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { ReactNode, SubmitEvent } from 'react'
import { Input } from '../../../../shadcn/components/ui/input'
import { Button } from '../../../../shadcn/components/ui/button'
import { run as read } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/milestone/read-milestones.functions'
import { run as write } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/milestone/manage-milestones.functions'
import type {
  Milestone,
  MilestoneWrite,
} from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'

type Scope = { subject: string; repositoryId: string }
const milestoneKey = ({ subject, repositoryId }: Scope) =>
  ['repository.milestones', subject, repositoryId] as const
export function milestoneOptions(scope: Scope, issueId?: string) {
  return queryOptions({
    queryKey: [...milestoneKey(scope), issueId ?? null],
    queryFn: async ({ signal }) => {
      const result = await read({ data: { ...scope, issueId }, signal })
      if (result.status !== 'ok') throw result
      return result.milestones
    },
  })
}
export function RepositoryMilestones({
  scope,
  issueId,
  canWrite,
  renderReminder,
}: {
  scope: Scope
  issueId?: string
  canWrite: boolean
  renderReminder?: (milestone: Milestone) => ReactNode
}) {
  const { useView, useCommand } = useRepository()
  const query = useView('milestones', milestoneOptions(scope, issueId))
  const [state, setState] = useState<'open' | 'closed'>('open')
  const [formId, setFormId] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<string | null>(null)
  const client = useQueryClient()
  const save = useCommand('milestone.change', {
    mutationFn: async (intent: MilestoneWrite) => {
      const result = await write({ data: { ...scope, ...intent } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: async () => {
      setFormId(null)
      setConfirm(null)
      await Promise.all([
        refreshFamilies(client, [milestoneKey(scope)]),
        refreshIssueViews(client, scope.subject, [scope.repositoryId]),
      ])
    },
  })
  if (query.isPending) return <p role="status">{msg.loading_milestones()}</p>
  if (query.isError)
    return <ReadFailure message={failureText(query.error)} onRetry={() => void query.refetch()} />
  const current = query.data.find((m) => m.assigned)
  const open = query.data.filter((m) => m.state === 'open')
  const shown = state === 'open' ? open : query.data.filter((m) => m.state === 'closed')
  return (
    <section
      aria-label={issueId ? msg.issue_milestone() : msg.repository_milestones()}
      className="grid gap-3"
    >
      <h2 className="text-lg font-semibold">{issueId ? msg.milestone() : msg.milestones_nav()}</h2>
      {issueId ? (
        canWrite ? (
          <label>
            {msg.associated_milestone()}
            <NativeSelect
              value={current?.id ?? ''}
              disabled={save.isPending}
              onChange={(event) => {
                const id = event.target.value
                if (id)
                  save.mutate({ action: 'assign', id, issueId, previousId: current?.id ?? null })
                else if (current) save.mutate({ action: 'unassign', id: current.id, issueId })
              }}
            >
              <NativeSelectOption value="">{msg.unassigned()}</NativeSelectOption>
              {query.data.map((m) => (
                <NativeSelectOption key={m.id} value={m.id}>
                  #{m.number} {m.title}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
        ) : (
          <p>{current?.title ?? msg.unassigned()}</p>
        )
      ) : (
        <>
          {canWrite && (
            <Button
              size="sm"
              variant="outline"
              className="w-fit"
              onClick={() => setFormId(crypto.randomUUID())}
            >
              {msg.add_milestone()}
            </Button>
          )}
          {canWrite && formId && (
            <MilestoneForm
              key={formId}
              id={formId}
              current={query.data.find((m) => m.id === formId)}
              save={save.mutate}
              pending={save.isPending}
              cancel={() => setFormId(null)}
            />
          )}
          <div
            className="flex flex-wrap gap-1 resource-list-toolbar"
            role="group"
            aria-label={msg.milestone_status()}
          >
            <Button
              size="sm"
              variant={state === 'open' ? 'default' : 'outline'}
              type="button"
              aria-pressed={state === 'open'}
              onClick={() => setState('open')}
            >
              {msg.open_count({ count: open.length })}
            </Button>
            <Button
              size="sm"
              variant={state === 'closed' ? 'default' : 'outline'}
              type="button"
              aria-pressed={state === 'closed'}
              onClick={() => setState('closed')}
            >
              {msg.closed_count({ count: query.data.length - open.length })}
            </Button>
          </div>
          {!shown.length && (
            <p className="py-3 text-sm text-muted-foreground">
              {state === 'open' ? msg.no_open_milestones() : msg.no_closed_milestones()}
            </p>
          )}
          {shown.length > 0 && (
            <div className="resource-list">
              {shown.map((m) => (
                <article
                  id={'milestone-' + m.number}
                  key={m.id}
                  className="grid gap-2 resource-list-row"
                >
                  <h3>
                    #{m.number} {m.title}
                  </h3>
                  <p>
                    {m.state === 'open' ? msg.open() : msg.closed()}
                    {m.dueOn && ' · ' + m.dueOn}
                  </p>
                  {m.description && <p>{m.description}</p>}
                  {m.state === 'open' && m.dueOn && renderReminder?.(m)}
                  {canWrite && (
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => setFormId(m.id)}>
                        {msg.edit()} {m.title}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={save.isPending}
                        onClick={() =>
                          save.mutate({
                            id: m.id,
                            version: m.version,
                            action: m.state === 'open' ? 'close' : 'reopen',
                          })
                        }
                      >
                        {m.state === 'open' ? msg.close() : msg.reopen_short()} {m.title}
                      </Button>
                      {confirm === m.id ? (
                        <>
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={save.isPending}
                            onClick={() =>
                              save.mutate({ action: 'delete', id: m.id, version: m.version })
                            }
                          >
                            {msg.confirm_delete()} {m.title}
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setConfirm(null)}>
                            {msg.cancel()}
                          </Button>
                        </>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => setConfirm(m.id)}>
                          {msg.delete()} {m.title}
                        </Button>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}
      {save.isError && <p role="alert">{failureText(save.error)}</p>}
    </section>
  )
}
function MilestoneForm({
  id,
  current,
  save,
  pending,
  cancel,
}: {
  id: string
  current?: Milestone
  save: (intent: MilestoneWrite) => void
  pending: boolean
  cancel: () => void
}) {
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    save({
      id,
      action: current ? 'edit' : 'create',
      version: current?.version ?? 0,
      title: formText(data.get('title')),
      description: formText(data.get('description')),
      dueOn: formText(data.get('date')) || null,
    })
  }
  return (
    <form onSubmit={submit} className="grid max-w-md gap-2 ui-panel">
      <label>
        {msg.milestone_name()}
        <Input name="title" required maxLength={256} defaultValue={current?.title} />
      </label>
      <label>
        {msg.due_date()}
        <Input type="date" name="date" defaultValue={current?.dueOn ?? ''} />
      </label>
      <label>
        {msg.description()}
        <Input name="description" maxLength={2048} defaultValue={current?.description} />
      </label>
      <Button size="sm" variant="default" type="submit" disabled={pending}>
        {msg.save_milestone()}
      </Button>
      <Button size="sm" variant="outline" type="button" onClick={cancel}>
        {msg.cancel()}
      </Button>
    </form>
  )
}
