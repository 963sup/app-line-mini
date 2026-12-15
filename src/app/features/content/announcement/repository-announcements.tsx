import type { InfiniteData } from '@tanstack/react-query'
import { formText } from '@/shadcn/lib/form-text'
import * as m from '@/app/i18n/generated/messages.js'
import { Textarea } from '@/shadcn/components/ui/textarea'
import { useState } from 'react'
import type { FormEvent } from 'react'
import {
  infiniteQueryOptions,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { failureText } from '../../../feedback/failure-text'
import { operateAnnouncement } from './operation'
import type { Command } from './operation'

type Scope = { subject: string; ownerId: string; repositoryId: string }
type Write = Extract<Command, { action: 'publish' | 'revise' | 'withdraw' }>

export const repositoryAnnouncementsKey = (subject: string) =>
  ['content.announcement.list', subject] as const

export function announcementOptions(scope: Scope) {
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

// Keep page cursors in source order. Every consumer uses the same chronology of loaded records.
function announcementsInOrder(
  data: InfiniteData<
    Extract<Awaited<ReturnType<typeof operateAnnouncement>>, { rows: unknown }>,
    string | null
  >,
) {
  return {
    ...data,
    rows: data.pages
      .flatMap((page) => page.rows)
      .sort((a, b) => b.publishedAt - a.publishedAt || a.id.localeCompare(b.id)),
  }
}
export function useRepositoryAnnouncements(scope: Scope) {
  const options = announcementOptions(scope)
  return useInfiniteQuery({ ...options, select: announcementsInOrder })
}

export function RepositoryAnnouncements({
  scope,
  onChanged,
}: {
  scope: Scope
  onChanged?: () => Promise<void>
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
  const rows = query.data?.rows ?? []

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft || change.isPending) return
    const fields = new FormData(event.currentTarget)
    const target = {
      ...scope,
      id: draft.id,
      title: formText(fields.get('title')).trim(),
      body: formText(fields.get('body')).trim(),
    }
    change.mutate(
      draft.version === undefined
        ? { ...target, action: 'publish' }
        : { ...target, action: 'revise', version: draft.version },
    )
  }

  return (
    <section aria-label={m.announcement_operations()} className="grid gap-2">
      <h3>{m.published_announcements()}</h3>
      {query.isPending && <p role="status">{m.loading_announcements()}</p>}
      {query.isError && <p role="alert">{failureText(query.error)}</p>}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
      {canWrite && !draft && (
        <Button size="sm" variant="outline" onClick={() => setDraft({ id: crypto.randomUUID() })}>
          {m.create_announcement()}
        </Button>
      )}
      {canWrite && draft && (
        <form
          key={draft.id}
          className="grid gap-3"
          aria-label={m.announcement_form()}
          onSubmit={save}
        >
          <label>
            {m.name()} <Input name="title" required maxLength={512} defaultValue={draft.title} />
          </label>
          <label>
            {m.announcement_content()}{' '}
            <Textarea name="body" required maxLength={8192} defaultValue={draft.body} />
          </label>
          <div className="flex gap-2">
            <Button size="sm" variant="default" type="submit" disabled={change.isPending}>
              {draft.version === undefined ? m.publish() : m.revise()}
            </Button>
            <Button
              size="sm"
              type="button"
              variant="outline"
              disabled={change.isPending}
              onClick={() => setDraft(undefined)}
            >
              {m.back()}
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
                  {m.edit()}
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
                  {m.withdraw_announcement()}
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
          {m.load_more()}
        </Button>
      )}
    </section>
  )
}
