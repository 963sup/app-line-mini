import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'
import { refreshFamilies } from '../../../query/query-refresh.model'
import { useRepository } from '../repository-use-repository.model'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { refreshIssueViews } from '../issue/repository-refresh-issue.model'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import type {
  Label,
  LabelTarget,
  LabelWrite,
} from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import { queryOptions, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { Input } from '../../../../shadcn/components/ui/input'
import { Button } from '../../../../shadcn/components/ui/button'
import { run as read } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/label/read-labels.functions'
import { run as write } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/label/manage-labels.functions'

type Scope = { subject: string; repositoryId: string }
const labelsKey = ({ subject, repositoryId }: Scope) =>
  ['repository.labels', subject, repositoryId] as const
export function labelOptions(scope: Scope, target?: LabelTarget) {
  return queryOptions({
    queryKey: [...labelsKey(scope), target ?? null],
    queryFn: async ({ signal }) => {
      const result = await read({ data: { ...scope, target }, signal })
      if (result.status !== 'ok') throw result
      return result.labels
    },
  })
}
export function RepositoryLabels({
  scope,
  canWrite,
  target,
}: {
  scope: Scope
  canWrite: boolean
  target?: LabelTarget
}) {
  const cache = useQueryClient()
  const { useView, useCommand } = useRepository()
  const query = useView('labels', labelOptions(scope, target))
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [creating, setCreating] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const save = useCommand('label.change', {
    mutationFn: async (command: LabelWrite) => {
      const result = await write({ data: { ...scope, ...command } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: async () => {
      setEditing(null)
      setCreating(null)
      setDeleting(null)
      await Promise.all([
        refreshFamilies(cache, [labelsKey(scope)]),
        refreshIssueViews(cache, scope.subject, [scope.repositoryId]),
      ])
    },
  })
  if (query.isPending) return <p role="status">{m.loading_labels()}</p>
  if (query.isError)
    return <ReadFailure message={failureText(query.error)} onRetry={() => void query.refetch()} />
  const visible = target && !canWrite ? query.data.filter((l) => l.assigned) : query.data
  const term = search.trim().toLocaleLowerCase()
  const shown = target
    ? visible
    : visible.filter((label) =>
        [label.name, label.description].some(
          (text) => typeof text === 'string' && text.toLocaleLowerCase().includes(term),
        ),
      )
  return (
    <section
      aria-label={
        target
          ? target.kind === 'issue'
            ? m.issue_labels()
            : m.discussion_labels()
          : m.repository_labels()
      }
      className="grid gap-3"
    >
      <h2 className="text-lg font-semibold">{target ? m.label() : m.labels_nav()}</h2>
      {!target &&
        canWrite &&
        (creating ? (
          <LabelForm
            key={creating}
            id={creating}
            pending={save.isPending}
            submit={save.mutate}
            cancel={() => setCreating(null)}
          />
        ) : (
          <Button
            size="sm"
            variant="outline"
            className="w-fit"
            onClick={() => setCreating(crypto.randomUUID())}
          >
            {m.add_label()}
          </Button>
        ))}
      {!target && (
        <Input
          aria-label={m.search_labels()}
          placeholder={m.search_name_description()}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      )}
      {shown.length === 0 && (
        <p className={target ? undefined : 'py-3 text-sm text-muted-foreground'}>
          {visible.length ? m.no_matching_labels() : m.no_labels()}
        </p>
      )}
      <ul className={!target && shown.length ? 'resource-list' : undefined}>
        {shown.map((l) => (
          <li
            key={l.id}
            className={
              target
                ? 'flex flex-wrap items-center gap-2 py-1'
                : 'resource-list-row flex flex-wrap items-center gap-2'
            }
          >
            <span
              className="inline-block size-3 rounded-full border"
              aria-hidden="true"
              style={{ backgroundColor: '#' + l.color }}
            />
            <span>{l.name}</span>
            {l.description && (
              <span className="min-w-0 flex-1 break-words text-muted-foreground">
                {l.description}
              </span>
            )}
            {canWrite &&
              (target ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={save.isPending}
                  aria-pressed={l.assigned}
                  onClick={() =>
                    save.mutate({ action: l.assigned ? 'unassign' : 'assign', id: l.id, target })
                  }
                >
                  {l.assigned ? m.remove() : m.assign()} {l.name}
                </Button>
              ) : editing === l.id ? (
                <LabelForm
                  id={l.id}
                  current={l}
                  pending={save.isPending}
                  submit={save.mutate}
                  cancel={() => setEditing(null)}
                />
              ) : deleting === l.id ? (
                <>
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={save.isPending}
                    onClick={() => save.mutate({ action: 'delete', id: l.id, version: l.version })}
                  >
                    {m.confirm_delete()} {l.name}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setDeleting(null)}>
                    {m.cancel()}
                  </Button>
                </>
              ) : (
                <>
                  <Button size="sm" variant="outline" onClick={() => setEditing(l.id)}>
                    {m.edit()} {l.name}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setDeleting(l.id)}>
                    {m.delete()} {l.name}
                  </Button>
                </>
              ))}
          </li>
        ))}
      </ul>
      {save.isError && <p role="alert">{failureText(save.error)}</p>}
    </section>
  )
}
function LabelForm({
  id,
  current,
  pending,
  submit,
  cancel,
}: {
  id: string
  current?: Label
  pending: boolean
  submit: (v: LabelWrite) => void
  cancel: () => void
}) {
  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    submit({
      action: current ? 'edit' : 'create',
      id,
      version: current?.version ?? 0,
      name: formText(data.get('name')),
      color: formText(data.get('color')),
      description: formText(data.get('description')),
    })
  }
  return (
    <form onSubmit={onSubmit} className="grid gap-2 ui-panel">
      <label>
        {m.label_name()}
        <Input name="name" required maxLength={128} defaultValue={current?.name} />
      </label>
      <label>
        {m.color()}
        <Input type="color" name="color" defaultValue={'#' + (current?.color ?? '0969da')} />
      </label>
      <label>
        {m.description()}
        <Input name="description" maxLength={512} defaultValue={current?.description} />
      </label>
      <Button size="sm" variant="default" type="submit" disabled={pending}>
        {m.save_label()}
      </Button>
      <Button size="sm" variant="outline" type="button" onClick={cancel}>
        {m.cancel()}
      </Button>
    </form>
  )
}
