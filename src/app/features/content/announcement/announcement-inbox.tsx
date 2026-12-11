import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as v from 'valibot'
import { contract } from '../../../../contexts/content/contracts/operations/announcement/announcement.contract'
import { Button } from '../../../../shadcn/components/ui/button'
import { failureText } from '../../../feedback/failure-text'

type Command = v.InferOutput<typeof contract.input>

async function operate(command: Command, signal?: AbortSignal) {
  const response = await fetch(contract.http.path, {
    method: contract.http.method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
    signal,
  })
  const result = v.parse(contract.output, await response.json())
  if (result.status !== 'ok') throw result
  if (!response.ok) throw response
  return result
}

export function AnnouncementInbox({ subject }: { subject: string }) {
  const client = useQueryClient()
  const queryKey = ['content', 'announcement-inbox', subject] as const
  const inbox = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const result = await operate({ action: 'inbox', expectedSubject: subject }, signal)
      if (!('announcements' in result)) throw new Error('Missing announcements')
      return result.announcements
    },
  })
  const mark = useMutation({
    mutationFn: (input: Extract<Command, { action: 'markRead' }>) => operate(input),
    onSettled: () => client.invalidateQueries({ queryKey }),
  })
  return (
    <section aria-label="個人公告" className="grid gap-3">
      <h2>個人公告</h2>
      {inbox.isPending && <p role="status">載入公告…</p>}
      {inbox.isError && <p role="alert">{failureText(inbox.error)}</p>}
      {mark.isError && <p role="alert">{failureText(mark.error)}</p>}
      {inbox.data?.length === 0 && <p>目前沒有公告。</p>}
      <ul className="resource-list">
        {inbox.data?.map(({ ownerId, repositoryId, id, record, read, repositoryName }) => (
          <li key={JSON.stringify([ownerId, repositoryId, id])} className="resource-list-row">
            <details>
              <summary>
                {record.title} · {read ? '已讀' : '未讀'}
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
                  標為已讀
                </Button>
              )}
            </details>
          </li>
        ))}
      </ul>
    </section>
  )
}
