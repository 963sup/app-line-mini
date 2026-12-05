import { failureText } from '../../../integrations/http/failure-text'
import type { LabelTarget } from '../domain/label'
import { queryOptions, useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Input } from '../../../shadcn/components/ui/input'
import { Button } from '../../../shadcn/components/ui/button'
import { run as read } from '../adapters/in/read-labels.functions'
import { run as write } from '../adapters/in/manage-labels.functions'
import type { LabelWrite } from '../application/ports/out/manage-labels'
import type { Label } from '../application/ports/out/read-labels'
type Scope = { subject: string; repositoryId: string }
const labelsKey = ({ subject, repositoryId }: Scope) =>
  ['repository.labels', subject, repositoryId] as const
function labelOptions(scope: Scope, target?: LabelTarget) {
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
  const query = useQuery(labelOptions(scope, target))
  const [editing, setEditing] = useState<string | null>(null)
  const [creating, setCreating] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const save = useMutation({
    mutationFn: async (command: LabelWrite) => {
      const result = await write({ data: { ...scope, ...command } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: async () => {
      setEditing(null)
      setCreating(null)
      setDeleting(null)
      await cache.invalidateQueries({ queryKey: labelsKey(scope) })
    },
  })
  if (query.isPending) return <p role="status">載入標籤…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)} <Button onClick={() => void query.refetch()}>重試</Button>
      </p>
    )
  const visible = target && !canWrite ? query.data.filter((l) => l.assigned) : query.data
  return (
    <section
      aria-label={target ? (target.kind === 'issue' ? 'Issue 標籤' : '討論標籤') : '儲存庫標籤'}
      className="grid gap-3"
    >
      <h2>{target ? '標籤' : 'Labels'}</h2>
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
          <Button onClick={() => setCreating(crypto.randomUUID())}>新增標籤</Button>
        ))}
      {visible.length === 0 && <p>尚無標籤。</p>}
      <ul>
        {visible.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center gap-2 py-1">
            <span
              className="inline-block size-3 rounded-full border"
              aria-hidden="true"
              style={{ backgroundColor: '#' + l.color }}
            />
            <span>{l.name}</span>
            {l.description && <span>{l.description}</span>}
            {canWrite &&
              (target ? (
                <Button
                  disabled={save.isPending}
                  aria-pressed={l.assigned}
                  onClick={() =>
                    save.mutate({ action: l.assigned ? 'unassign' : 'assign', id: l.id, target })
                  }
                >
                  {l.assigned ? '解除' : '指派'} {l.name}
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
                    disabled={save.isPending}
                    onClick={() => save.mutate({ action: 'delete', id: l.id, version: l.version })}
                  >
                    確認刪除 {l.name}
                  </Button>
                  <Button onClick={() => setDeleting(null)}>取消</Button>
                </>
              ) : (
                <>
                  <Button onClick={() => setEditing(l.id)}>編輯 {l.name}</Button>
                  <Button onClick={() => setDeleting(l.id)}>刪除 {l.name}</Button>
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
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    submit({
      action: current ? 'edit' : 'create',
      id,
      version: current?.version ?? 0,
      name: String(data.get('name')),
      color: String(data.get('color')),
      description: String(data.get('description')),
    })
  }
  return (
    <form onSubmit={onSubmit} className="grid gap-2">
      <label>
        標籤名稱
        <Input name="name" required maxLength={128} defaultValue={current?.name} />
      </label>
      <label>
        顏色
        <Input type="color" name="color" defaultValue={'#' + (current?.color ?? '0969da')} />
      </label>
      <label>
        描述
        <Input name="description" maxLength={512} defaultValue={current?.description} />
      </label>
      <Button type="submit" disabled={pending}>
        儲存標籤
      </Button>
      <Button type="button" onClick={cancel}>
        取消
      </Button>
    </form>
  )
}
