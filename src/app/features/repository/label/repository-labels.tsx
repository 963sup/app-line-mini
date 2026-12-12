import { repositoryKeys } from '../query-keys'
import { failureText } from '@/app/feedback/failure-text'
import type { LabelTarget } from '../../../../contexts/repository/contracts/client.ts'
import { queryOptions, useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Input } from '../../../../shadcn/components/ui/input'
import { Button } from '../../../../shadcn/components/ui/button'
import { run as read } from '../../../../routes/functions/repository/label/read-labels.functions'
import { run as write } from '../../../../routes/functions/repository/label/manage-labels.functions'
import type { LabelWrite } from '../../../../contexts/repository/contracts/client.ts'
import type { Label } from '../../../../contexts/repository/contracts/client.ts'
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
  const [search, setSearch] = useState('')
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
      await Promise.all([
        cache.invalidateQueries({ queryKey: labelsKey(scope) }),
        cache.invalidateQueries({ queryKey: repositoryKeys.issueActor(scope.subject) }),
      ])
    },
  })
  if (query.isPending) return <p role="status">載入標籤…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          重試
        </Button>
      </p>
    )
  const visible = target && !canWrite ? query.data.filter((l) => l.assigned) : query.data
  const term = search.trim().toLocaleLowerCase()
  const shown = target
    ? visible
    : visible.filter((label) =>
        [label.name, label.description].some((text) => text?.toLocaleLowerCase().includes(term)),
      )
  return (
    <section
      aria-label={target ? (target.kind === 'issue' ? 'Issue 標籤' : '討論標籤') : '儲存庫標籤'}
      className="grid gap-3"
    >
      <h2 className="text-lg font-semibold">{target ? '標籤' : 'Labels'}</h2>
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
            新增標籤
          </Button>
        ))}
      {!target && (
        <Input
          aria-label="搜尋標籤"
          placeholder="搜尋名稱或說明"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      )}
      {shown.length === 0 && (
        <p className={target ? undefined : 'py-3 text-sm text-muted-foreground'}>
          {visible.length ? '沒有符合搜尋的標籤。' : '尚無標籤。'}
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
                    size="sm"
                    variant="destructive"
                    disabled={save.isPending}
                    onClick={() => save.mutate({ action: 'delete', id: l.id, version: l.version })}
                  >
                    確認刪除 {l.name}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setDeleting(null)}>
                    取消
                  </Button>
                </>
              ) : (
                <>
                  <Button size="sm" variant="outline" onClick={() => setEditing(l.id)}>
                    編輯 {l.name}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setDeleting(l.id)}>
                    刪除 {l.name}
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
    <form onSubmit={onSubmit} className="grid gap-2 ui-panel">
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
      <Button size="sm" variant="default" type="submit" disabled={pending}>
        儲存標籤
      </Button>
      <Button size="sm" variant="outline" type="button" onClick={cancel}>
        取消
      </Button>
    </form>
  )
}
