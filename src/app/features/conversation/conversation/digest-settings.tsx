import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { failureText } from '@/app/feedback/failure-text'
import { contract } from '../../../../contexts/conversation/contracts/operations/digest-subscription/digest-subscription.contract'
import { run } from '../../../../routes/functions/conversation/digest-subscription/digest-subscription.functions'

type Scope = { destination: string; groupId: string; repositoryId: string }
export type DigestAction = keyof typeof contract.actions

/** 每個群組獨立確認告知與接收者；伺服器依目前工作階段核對 LINE 帳戶。 */
export function DigestSettings({
  scope,
  subject,
  operation,
}: {
  scope: Scope
  subject: string
  operation?: DigestAction
}) {
  const [open, setOpen] = useState(false)
  const [recipient, setRecipient] = useState('')
  const [notice, setNotice] = useState('')
  const client = useQueryClient()
  const key = ['conversation.digest', subject, scope.destination, scope.groupId, scope.repositoryId]
  const target = {
    subject,
    groupId: scope.groupId,
    destination: scope.destination,
    resource: { kind: 'Repository', id: scope.repositoryId } as const,
  }
  const settings = useQuery({
    enabled: open,
    queryKey: key,
    queryFn: async ({ signal }) => {
      const result = await run({ data: { ...target, action: 'read' }, signal })
      if (result.status !== 'ok' || !('nextAt' in result)) throw result
      return result
    },
  })
  const change = useMutation({
    mutationFn: async (to: string | null) => {
      if (!settings.data) throw new Error('Missing subscription revision')
      const { policyId, version } = settings.data
      const revision = { ...target, policyId, version }
      const data =
        to === null
          ? { ...revision, action: 'cancel' as const }
          : { ...revision, action: 'subscribe' as const, recipient: to, notice }
      const result = await run({ data })
      if (result.status !== 'ok') throw result
    },
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  })
  return (
    <section aria-label={'群組摘要 · ' + scope.groupId}>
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
              {(!operation || operation === 'cancel') && (
                <Button size="sm" disabled={change.isPending} onClick={() => change.mutate(null)}>
                  取消每日私訊
                </Button>
              )}
            </>
          ) : !operation || operation === 'subscribe' ? (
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
          ) : (
            <p>尚未啟用每日私訊</p>
          )
        ) : (
          <p role="status">讀取排程中…</p>
        ))}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </section>
  )
}

const labels = { read: '查閱', subscribe: '啟用每日私訊', cancel: '取消每日私訊' }

/** Displays the source IDs for the three independently selectable subscription operations. */
export function DigestOperationChoices({
  operation,
  select,
}: {
  operation: DigestAction | undefined
  select(action: DigestAction): void
}) {
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="摘要訂閱操作">
      {(['read', 'subscribe', 'cancel'] as const).map((action) => (
        <Button
          key={action}
          variant="outline"
          aria-pressed={operation === action}
          data-operation-id={contract.actions[action].operationId}
          onClick={() => select(action)}
        >
          {labels[action]}
        </Button>
      ))}
    </div>
  )
}
