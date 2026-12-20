import { refreshFamilies } from '../../../query/query-refresh.model'
import { announcementInboxKey } from '../content-query-keys.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import { failureText } from '../../../feedback/feedback-failure-text.model'
import { operateAnnouncement } from './content-operate-announcement.model'
import type { Command } from './content-operate-announcement.model'

export function AnnouncementInbox({ subject }: { subject: string }) {
  const client = useQueryClient()
  const queryKey = announcementInboxKey(subject)
  const inbox = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const result = await operateAnnouncement(
        { action: 'inbox', expectedSubject: subject },
        signal,
      )
      if (!('announcements' in result)) throw new Error('Missing announcements')
      return result.announcements
    },
  })
  const mark = useMutation({
    mutationFn: (input: Extract<Command, { action: 'markRead' }>) => operateAnnouncement(input),
    onSettled: () => refreshFamilies(client, [queryKey]),
  })
  return (
    <section aria-label={m.personal_announcements()} className="ui-panel grid gap-3">
      <h2>{m.personal_announcements()}</h2>
      {inbox.isPending && <p role="status">{m.loading_announcements()}</p>}
      {inbox.isError && <p role="alert">{failureText(inbox.error)}</p>}
      {mark.isError && <p role="alert">{failureText(mark.error)}</p>}
      {inbox.isSuccess && inbox.data.length === 0 && <p>{m.no_announcements()}</p>}
      <ul className="resource-list">
        {inbox.isSuccess &&
          inbox.data.map(({ ownerId, repositoryId, id, record, read, repositoryName }) => (
            <li key={JSON.stringify([ownerId, repositoryId, id])} className="resource-list-row">
              <details>
                <summary>
                  {record.title} · {read ? m.read_zh() : m.unread_zh()}
                </summary>
                <p>{repositoryName}</p>
                <p className="whitespace-pre-wrap">{record.body}</p>
                {!read && (
                  <Button
                    variant="outline"
                    disabled={mark.isPending}
                    onClick={() =>
                      mark.mutate({
                        action: 'markRead',
                        ownerId,
                        repositoryId,
                        id,
                        version: record.version,
                        expectedSubject: subject,
                      })
                    }
                  >
                    {m.mark_read()}
                  </Button>
                )}
              </details>
            </li>
          ))}
      </ul>
    </section>
  )
}
