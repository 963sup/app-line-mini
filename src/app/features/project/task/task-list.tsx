import { useState } from 'react'
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { failureText } from '@/app/feedback/failure-text'
import { run } from '../../../../routes/functions/project/task/task.functions'
import type { TaskRequest } from '../../../../contexts/project/contracts/operations/task/task.contract'

type Scope = Pick<TaskRequest, 'subject' | 'ownerId' | 'repositoryId'>
type Write = Exclude<TaskRequest, { action: 'list' }>
type TaskRow = { id: string; title: string; date: string | null; completed: boolean }

export const projectTaskListKey = (subject: string) => ['project.task.list', subject] as const

export function TaskList({ scope, onChanged }: { scope: Scope; onChanged?: () => Promise<void> }) {
  const cache = useQueryClient()
  const key = [
    ...projectTaskListKey(scope.subject),
    scope.ownerId,
    scope.repositoryId ?? null,
  ] as const
  const personal = scope.repositoryId === undefined
  const [editing, setEditing] = useState<{ id: string; row?: TaskRow }>()
  const list = useInfiniteQuery({
    queryKey: key,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const result = await run({ data: { ...scope, action: 'list', cursor: pageParam }, signal })
      if (!('rows' in result)) throw result
      return result
    },
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  })
  const write = useMutation({
    mutationFn: async (data: Write) => {
      const result = await run({ data })
      if (result.status !== 'ok') throw result
    },
    onSuccess: () => setEditing(undefined),
    onSettled: async () => {
      await Promise.all([cache.invalidateQueries({ queryKey: key }), onChanged?.()])
    },
  })
  if (list.isPending) return <p role="status">載入待辦…</p>
  if (list.isError) return <p role="alert">{failureText(list.error)}</p>
  const rows = list.data.pages.flatMap((page) => page.rows)
  const canWrite = list.data.pages[0]?.canWrite

  return (
    <div className="grid min-w-0 gap-3">
      {write.isError && <p role="alert">{failureText(write.error)}</p>}
      {canWrite && !editing && (
        <Button
          variant="outline"
          onClick={() => {
            write.reset()
            setEditing({ id: crypto.randomUUID() })
          }}
        >
          建立待辦
        </Button>
      )}
      {canWrite && editing && (
        <form
          key={editing.id}
          aria-label={editing.row ? '編輯事項' : '建立事項'}
          className="grid max-w-lg gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            if (write.isPending) return
            const data = new FormData(event.currentTarget)
            const title = String(data.get('title') ?? '').trim()
            const date = String(data.get('date') ?? '') || null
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
            名稱 <Input name="title" required maxLength={512} defaultValue={editing.row?.title} />
          </label>
          <label>
            日期 <Input name="date" type="date" defaultValue={editing.row?.date ?? ''} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={write.isPending}>
              {editing.row ? '儲存修改' : '建立'}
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
              取消
            </Button>
          </div>
        </form>
      )}
      {rows.length === 0 ? (
        <p>目前沒有待辦。</p>
      ) : (
        <ul className="resource-list">
          {rows.map((row) => (
            <li key={row.id} className="resource-list-row">
              <strong>{row.title}</strong>
              <span>{row.date ?? '日期未定'}</span>
              {row.completed && <span>{personal ? '已完成' : '已結案'}</span>}
              {canWrite && !row.completed && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!!editing || write.isPending}
                    onClick={() => {
                      write.reset()
                      setEditing({ id: row.id, row })
                    }}
                  >
                    編輯
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!!editing || write.isPending}
                    onClick={() => write.mutate({ ...scope, id: row.id, action: 'complete' })}
                  >
                    {personal ? '完成' : '結案'}
                  </Button>
                </>
              )}
              {canWrite && personal && row.completed && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!!editing || write.isPending}
                  onClick={() =>
                    write.mutate({
                      ...scope,
                      repositoryId: undefined,
                      id: row.id,
                      action: 'reopen',
                    })
                  }
                >
                  重新開啟
                </Button>
              )}
              {canWrite && personal && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!!editing || write.isPending}
                  onClick={() =>
                    write.mutate({
                      ...scope,
                      repositoryId: undefined,
                      id: row.id,
                      action: 'delete',
                    })
                  }
                >
                  刪除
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
          載入更多
        </Button>
      )}
    </div>
  )
}
