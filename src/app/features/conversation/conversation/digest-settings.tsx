import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { failureText } from '@/app/feedback/failure-text'

type Scope = { destination: string; groupId: string; repositoryId: string }

/** 每個群組獨立確認告知與接收者；伺服器依目前工作階段核對 LINE 帳戶。 */
export function DigestSettings({ scope, subject }: { scope: Scope; subject: string }) {
  const [open, setOpen] = useState(false)
  const [recipient, setRecipient] = useState('')
  const [notice, setNotice] = useState('')
  const client = useQueryClient()
  const key = ['conversation.digest', subject, scope.destination, scope.groupId, scope.repositoryId]
  async function post(fields: object) {
    const res = await fetch('/api/line/group-notifications', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        expectedSubject: subject,
        groupId: scope.groupId,
        destination: scope.destination,
        resource: { kind: 'Repository', id: scope.repositoryId },
        ...fields,
      }),
    })
    if (!res.ok) throw res
    return res.json()
  }
  const settings = useQuery({
    enabled: open,
    queryKey: key,
    queryFn: (): Promise<{ policyId: string; version: number; nextAt: number | null }> =>
      post({ action: 'conversation-digest-settings' }),
  })
  const change = useMutation({
    mutationFn: (to: string | null) =>
      post({
        action: 'conversation-set-digest',
        policyId: settings.data!.policyId,
        version: settings.data!.version,
        recipient: to,
        ...(to && { notice }),
      }),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  })
  return (
    <section>
      <Button size="sm" variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
        每日群組摘要與提醒 · {scope.groupId}
      </Button>
      {open &&
        (settings.isError ? (
          <p role="alert">{failureText(settings.error)}</p>
        ) : settings.data ? (
          settings.data.nextAt ? (
            <>
              <p>
                下次排程{' '}
                <time dateTime={new Date(settings.data.nextAt).toISOString()}>
                  {new Date(settings.data.nextAt).toLocaleString()}
                </time>
              </p>
              <Button size="sm" disabled={change.isPending} onClick={() => change.mutate(null)}>
                取消每日私訊
              </Button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                change.mutate(recipient)
              }}
            >
              <label>
                本人的 LINE 使用者 ID
                <Input
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  required
                  pattern="U[0-9a-fA-F]{32}"
                />
              </label>
              <label>
                成員已同意每日摘要與提醒的告知紀錄
                <Input
                  value={notice}
                  onChange={(e) => setNotice(e.target.value)}
                  required
                  maxLength={300}
                />
              </label>
              <Button type="submit" size="sm" disabled={change.isPending}>
                啟用每日私訊
              </Button>
            </form>
          )
        ) : (
          <p role="status">讀取排程中…</p>
        ))}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </section>
  )
}
