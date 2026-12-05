import { failureText } from '../../../integrations/http/failure-text'
import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../shadcn/components/ui/button'
import { Input } from '../../../shadcn/components/ui/input'
import type { Project, ProjectItem, ProjectViewSummary } from '../domain/project'
import type { ViewAction } from '../application/ports/out/manage-views'
import { run } from '../adapters/in/manage-views.functions'
import { projectKeys } from './query-keys'
type Scope = { subject: string; ownerId: string; projectId: string }
export function ViewForm({
  scope,
  current,
  onSaved,
  onDeleted,
}: {
  scope: Scope
  current?: ProjectViewSummary
  onSaved?: (id: string) => void
  onDeleted?: () => void
}) {
  const cache = useQueryClient(),
    [newId, setNewId] = useState(() => crypto.randomUUID()),
    [confirm, setConfirm] = useState(false)
  const change = useMutation({
    mutationFn: async (command: ViewAction) => {
      const result = await run({ data: { ...command, subject: scope.subject } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: async (_result, command) => {
      await cache.invalidateQueries({ queryKey: projectKeys.list(scope.subject, scope.ownerId) })
      if (command.action === 'delete') onDeleted?.()
      else if (command.action === 'create') {
        setNewId(crypto.randomUUID())
        onSaved?.(command.viewId)
      }
    },
  })
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const values = new FormData(e.currentTarget),
      sort = values.get('sort')
    if (sort !== 'source' && sort !== 'asc' && sort !== 'desc') return
    const fields = {
      projectId: scope.projectId,
      name: String(values.get('name')),
      filter: String(values.get('filter')),
      sort,
    } as const
    change.mutate(
      current
        ? { action: 'update', ...fields, viewId: current.id, version: current.version }
        : { action: 'create', ...fields, viewId: newId },
    )
  }
  return (
    <form className="grid max-w-md gap-2" onSubmit={submit}>
      <label>
        視圖名稱
        <Input name="name" required maxLength={128} defaultValue={current?.name} />
      </label>
      <label>
        視圖標題篩選
        <Input name="filter" maxLength={128} defaultValue={current?.filter} />
      </label>
      <label>
        項目排序
        <select name="sort" defaultValue={current?.sort ?? 'source'}>
          <option value="source">來源順序</option>
          <option value="asc">標題升序</option>
          <option value="desc">標題降序</option>
        </select>
      </label>
      <Button type="submit" disabled={change.isPending}>
        {current ? '儲存視圖' : '建立表格視圖'}
      </Button>
      {current && (
        <Button
          type="button"
          disabled={change.isPending}
          onClick={() =>
            confirm
              ? change.mutate({
                  action: 'delete',
                  viewId: current.id,
                  projectId: scope.projectId,
                  version: current.version,
                })
              : setConfirm(true)
          }
        >
          {confirm ? '確認刪除視圖' : '刪除視圖'}
        </Button>
      )}
      {confirm && (
        <Button type="button" onClick={() => setConfirm(false)}>
          取消刪除
        </Button>
      )}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </form>
  )
}
export function ProjectTableView({
  project,
  view,
  renderItem,
}: {
  project: Project
  view: ProjectViewSummary
  renderItem: (item: ProjectItem) => ReactNode
}) {
  const items = project.items.filter((i) =>
    i.title.toLocaleLowerCase().includes(view.filter.toLocaleLowerCase()),
  )
  if (view.sort !== 'source')
    items.sort(
      (a, b) =>
        (view.sort === 'asc' ? 1 : -1) * a.title.localeCompare(b.title) || a.id.localeCompare(b.id),
    )
  return (
    <section aria-label={view.name}>
      <h2>{view.name}</h2>
      {items.length ? (
        <table>
          <thead>
            <tr>
              <th>項目</th>
              <th>來源</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id}>
                <td>{renderItem(i)}</td>
                <td>{i.kind === 'draft' ? '專案草稿' : i.repositoryName}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>此視圖沒有可見的符合項目。</p>
      )}
    </section>
  )
}
