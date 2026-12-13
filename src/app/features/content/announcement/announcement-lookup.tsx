import * as m from '@/app/i18n/generated/messages.js'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { failureText } from '@/app/feedback/failure-text'

type Scope = { subject: string; ownerId: string; repositoryId: string }
import { operateAnnouncement } from './operation'

export function AnnouncementLookup({ scope }: { scope: Scope }) {
  const [id, setId] = useState('')
  const [target, setTarget] = useState<{ id: string; feed: boolean }>()
  const query = useQuery({
    queryKey: ['content.announcement.lookup', scope, target],
    enabled: !!target,
    retry: false,
    queryFn: ({ signal }) => {
      if (!target) throw Error(m.validation_announcement_id())
      return operateAnnouncement(
        target.feed
          ? {
              action: 'feed',
              references: [
                { ownerId: scope.ownerId, repositoryId: scope.repositoryId, id: target.id },
              ],
            }
          : { ...scope, action: 'read', id: target.id },
        signal,
      )
    },
  })
  const records =
    query.data && !query.isError
      ? 'entries' in query.data
        ? query.data.entries.map((entry) => entry.record)
        : 'record' in query.data && query.data.record
          ? [query.data.record]
          : []
      : []
  return (
    <section className="grid gap-2" aria-label={m.announcement_view()}>
      <label>
        {m.announcement_id()}
        <Input
          value={id}
          onChange={(event) => {
            setId(event.target.value)
            setTarget(undefined)
          }}
        />
      </label>
      <Button
        disabled={!id.trim() || query.isFetching}
        onClick={() => setTarget({ id: id.trim(), feed: false })}
      >
        {m.view_single_announcement()}
      </Button>
      <Button
        disabled={!id.trim() || query.isFetching}
        onClick={() => setTarget({ id: id.trim(), feed: true })}
      >
        {m.view_announcement_feed()}
      </Button>
      {target && (
        <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>
          {m.reload_announcements()}
        </Button>
      )}
      {query.isError && <p role="alert">{failureText(query.error)}</p>}
      {query.isSuccess && !records.length && <p>{m.no_accessible_announcements()}</p>}
      {records.map((record) => (
        <article key={record.id}>
          <h4>{record.title}</h4>
          <p>{record.body}</p>
          <p>
            {record.state}
            {m.version_suffix({ version: record.version })}
          </p>
        </article>
      ))}
    </section>
  )
}
