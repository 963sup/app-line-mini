import { refreshFamilies, refreshSources } from '../../../query/query-refresh.model'
import { announcementInboxKey, repositoryAnnouncementsKey } from '../content-query-keys.model'
import type { InfiniteData } from '@tanstack/react-query'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Textarea } from '@/interfaces/shadcn/components/ui/textarea'
import { useState } from 'react'
import type { SubmitEvent } from 'react'
import {
  infiniteQueryOptions,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { failureText } from '../../../feedback/feedback-failure-text.model'
import { operateAnnouncement } from './content-operate-announcement.model'
import type { Command } from './content-operate-announcement.model'

type Scope = { subject: string; ownerId: string; repositoryId: string }
type Write = Extract<Command, { action: 'publish' | 'revise' | 'withdraw' }>

export function announcementOptions(scope: Scope) {
  return infiniteQueryOptions({
    queryKey: [...repositoryAnnouncementsKey(scope.subject), scope] as const,
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) => {
      const result = await operateAnnouncement(
        { ...scope, action: 'list', cursor: pageParam ?? undefined },
        signal,
      )
      if (!('rows' in result)) throw new Error('Missing announcement list')
      return result
    },
    select: announcementsInOrder,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  })
}

// Firestore owns the total order, including sub-millisecond ties.
function announcementsInOrder(
  data: InfiniteData<
    Extract<Awaited<ReturnType<typeof operateAnnouncement>>, { rows: unknown }>,
    string | null
  >,
) {
  return {
    ...data,
    rows: [
      ...new Map(data.pages.flatMap((page) => page.rows).map((row) => [row.id, row])).values(),
    ],
  }
}

export function RepositoryAnnouncements({
  scope,
  onChanged,
}: {
  scope: Scope
  onChanged?: () => Promise<void>
}) {
  const client = useQueryClient()
  const options = announcementOptions(scope)
  const query = useInfiniteQuery(options)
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
        refreshSources(client, [options.queryKey]),
        refreshFamilies(client, [announcementInboxKey(scope.subject)]),
        onChanged?.(),
      ]),
  })
  const canWrite = query.isSuccess && query.data.pages[0]?.canWrite
  const rows = query.isSuccess ? query.data.rows : []

  function submitAnnouncement(event: SubmitEvent<HTMLFormElement>) {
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
          onSubmit={submitAnnouncement}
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
