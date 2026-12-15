import { formText } from '@/shadcn/lib/form-text'
import * as m from '@/app/i18n/generated/messages.js'
import { Suspense, lazy, useState } from 'react'
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { failureText } from '@/app/feedback/failure-text'
import { run } from '../../../../routes/functions/project/task/task.functions'
import type { TaskRequest } from '../../../../contexts/project/contracts/operations/task/task.contract'

import { projectKeys } from '../query-keys'
import { taskListOptions } from './task-query'

const MoveTaskForm = lazy(async () => ({
  default: (await import('./move-task-form')).MoveTaskForm,
}))

type Scope = Pick<TaskRequest, 'subject' | 'ownerId' | 'repositoryId'>
type Write = Exclude<TaskRequest, { action: 'list' }>
type TaskRow = { id: string; title: string; date: string | null; completed: boolean }

export function TaskList({ scope, onChanged }: { scope: Scope; onChanged?: () => Promise<void> }) {
  const cache = useQueryClient()
  const options = taskListOptions(scope)
  const key = options.queryKey
  const personal = scope.repositoryId === undefined
  const [editing, setEditing] = useState<{ id: string; row?: TaskRow }>()
  const [moving, setMoving] = useState<TaskRow>()
  const list = useInfiniteQuery(options)
  const write = useMutation({
    mutationFn: async (data: Write) => {
      const result = await run({ data })
      if (result.status !== 'ok') throw result
    },
    onSuccess: () => {
      setEditing(undefined)
      setMoving(undefined)
    },
    onSettled: async (_result, _error, command) => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: key }),
        onChanged?.(),
        command.action === 'move-to-project' &&
          cache.invalidateQueries({ queryKey: projectKeys.list(scope.subject, scope.ownerId) }),
      ])
    },
  })
  if (list.isPending) return <p role="status">{m.loading_tasks()}</p>
  if (list.isError) return <p role="alert">{failureText(list.error)}</p>
  const rows = list.data.pages.flatMap((page) => page.rows)
  const canWrite = list.data.pages[0]?.canWrite

  return (
    <div className="grid min-w-0 gap-3">
      {write.isError && <p role="alert">{failureText(write.error)}</p>}
      {canWrite && !editing && !moving && (
        <Button
          variant="outline"
          onClick={() => {
            write.reset()
            setEditing({ id: crypto.randomUUID() })
          }}
        >
          {m.create_task()}
        </Button>
      )}
      {canWrite && editing && (
        <form
          key={editing.id}
          aria-label={editing.row ? m.edit_item() : m.create_item()}
          className="grid max-w-lg gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            if (write.isPending) return
            const data = new FormData(event.currentTarget)
            const title = formText(data.get('title')).trim()
            const date = formText(data.get('date')) || null
            const target = { ...scope, id: editing.id, title, date }
            write.mutate(
              editing.row
                ? {
                    ...target,
                    action: 'edit',
                    expectedTitle: editing.row.title,
                    expectedDate: editing.row.date,
                  }
                : { ...target, action: 'create' },
            )
          }}
        >
          <label>
            {m.name()}{' '}
            <Input name="title" required maxLength={512} defaultValue={editing.row?.title} />
          </label>
          <label>
            {m.date()} <Input name="date" type="date" defaultValue={editing.row?.date ?? ''} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={write.isPending}>
              {editing.row ? m.save_changes() : m.create()}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={write.isPending}
              onClick={() => {
                setEditing(undefined)
                write.reset()
              }}
            >
              {m.cancel()}
            </Button>
          </div>
        </form>
      )}
      {rows.length === 0 ? (
        <p>{m.no_tasks()}</p>
      ) : (
        <ul className="resource-list">
          {rows.map((row) => (
            <li key={row.id} className="resource-list-row">
              <strong>{row.title}</strong>
              <span>{row.date ?? m.date_undecided()}</span>
              {row.completed && <span>{personal ? m.completed_zh() : m.resolved()}</span>}
              {canWrite && !row.completed && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!!editing || !!moving || write.isPending}
                    onClick={() => {
                      write.reset()
                      setEditing({ id: row.id, row })
                    }}
                  >
                    {m.edit()}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!!editing || !!moving || write.isPending}
                    onClick={() => write.mutate({ ...scope, id: row.id, action: 'complete' })}
                  >
                    {personal ? m.done_zh() : m.close_issue()}
                  </Button>
                </>
              )}
              {canWrite && personal && !row.completed && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!!editing || !!moving || write.isPending}
                  onClick={() => {
                    write.reset()
                    setMoving(row)
                  }}
                >
                  {m.move_task_to_project()}
                </Button>
              )}
              {moving?.id === row.id && (
                <Suspense fallback={<p role="status">{m.loading_project_list()}</p>}>
                  <MoveTaskForm
                    subject={scope.subject}
                    row={moving}
                    busy={write.isPending}
                    onMove={(command) => write.mutate(command)}
                    onCancel={() => {
                      setMoving(undefined)
                      write.reset()
                    }}
                  />
                </Suspense>
              )}
              {canWrite && personal && row.completed && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!!editing || !!moving || write.isPending}
                  onClick={() =>
                    write.mutate({
                      ...scope,
                      repositoryId: undefined,
                      id: row.id,
                      action: 'reopen',
                    })
                  }
                >
                  {m.reopen()}
                </Button>
              )}
              {canWrite && personal && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!!editing || !!moving || write.isPending}
                  onClick={() =>
                    write.mutate({
                      ...scope,
                      repositoryId: undefined,
                      id: row.id,
                      action: 'delete',
                    })
                  }
                >
                  {m.delete()}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {list.hasNextPage && (
        <Button
          variant="outline"
          disabled={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          {m.load_more()}
        </Button>
      )}
    </div>
  )
}
