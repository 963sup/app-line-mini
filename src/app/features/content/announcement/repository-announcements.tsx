import { Textarea } from '@/shadcn/components/ui/textarea'
import { useState, type FormEvent } from 'react'
import {
  infiniteQueryOptions,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { failureText } from '../../../feedback/failure-text'
import { operateAnnouncement, type Command } from './operation'

type Scope = { subject: string; ownerId: string; repositoryId: string }
type Write = Extract<Command, { action: 'publish' | 'revise' | 'withdraw' }>

export const repositoryAnnouncementsKey = (subject: string) =>
  ['content.announcement.list', subject] as const

function announcementOptions(scope: Scope) {
  return infiniteQueryOptions({
    queryKey: [...repositoryAnnouncementsKey(scope.subject), scope] as const,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) => {
      const result = await operateAnnouncement(
        { ...scope, action: 'list', cursor: pageParam ?? undefined },
        signal,
      )
      if (!('rows' in result)) throw new Error('Missing announcement list')
      return result
    },
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  })
}

export function useRepositoryAnnouncements(scope: Scope) {
  return useInfiniteQuery(announcementOptions(scope))
}

export function RepositoryAnnouncements({
  scope,
  onChanged,
}: {
  scope: Scope
  onChanged?(): Promise<void>
}) {
  const client = useQueryClient()
  const query = useRepositoryAnnouncements(scope)
  const [draft, setDraft] = useState<{
    id: string
    title?: string
    body?: string
    version?: number
  }>()
  const change = useMutation({
    mutationFn: (command: Write) => operateAnnouncement(command),
    onSuccess: () => setDraft(undefined),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: repositoryAnnouncementsKey(scope.subject) }),
        client.invalidateQueries({ queryKey: ['content', 'announcement-inbox', scope.subject] }),
        onChanged?.(),
      ]),
  })
  const canWrite = query.data?.pages[0]?.canWrite
  const rows = query.data?.pages.flatMap((page) => page.rows) ?? []

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft || change.isPending) return
    const fields = new FormData(event.currentTarget)
    const target = {
      ...scope,
      id: draft.id,
      title: String(fields.get('title')).trim(),
      body: String(fields.get('body')).trim(),
    }
    change.mutate(
      draft.version === undefined
        ? { ...target, action: 'publish' }
        : { ...target, action: 'revise', version: draft.version },
    )
  }

  return (
    <section aria-label="公告操作" className="grid gap-2">
      <h3>已發布公告</h3>
      {query.isPending && <p role="status">載入公告…</p>}
      {query.isError && <p role="alert">{failureText(query.error)}</p>}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
      {canWrite && !draft && (
        <Button size="sm" variant="outline" onClick={() => setDraft({ id: crypto.randomUUID() })}>
          建立公告
        </Button>
      )}
      {canWrite && draft && (
        <form key={draft.id} className="grid gap-3" aria-label="公告表單" onSubmit={save}>
          <label>
            名稱 <Input name="title" required maxLength={512} defaultValue={draft.title} />
          </label>
          <label>
            公告內容 <Textarea name="body" required maxLength={8192} defaultValue={draft.body} />
          </label>
          <div className="flex gap-2">
            <Button size="sm" variant="default" type="submit" disabled={change.isPending}>
              {draft.version === undefined ? '發布' : '修訂'}
            </Button>
            <Button
              size="sm"
              type="button"
              variant="outline"
              disabled={change.isPending}
              onClick={() => setDraft(undefined)}
            >
              返回
            </Button>
          </div>
        </form>
      )}
      <ul className="resource-list">
        {rows.map((row) => (
          <li key={row.id} className="resource-list-row">
            <strong>{row.title}</strong>
            <small className="break-all">ID：{row.id}</small>
            <p className="whitespace-pre-wrap">{row.body}</p>
            {canWrite && (
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!!draft || change.isPending}
                  onClick={() => setDraft(row)}
                >
                  編輯
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={change.isPending}
                  onClick={() =>
                    change.mutate({
                      ...scope,
                      id: row.id,
                      action: 'withdraw',
                      version: row.version,
                    })
                  }
                >
                  撤回公告
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {query.hasNextPage && (
        <Button
          size="sm"
          variant="outline"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          載入更多
        </Button>
      )}
    </section>
  )
}
