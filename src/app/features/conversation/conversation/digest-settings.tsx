import { formatDateTime } from '@/app/i18n/formatting'
import * as m from '@/app/i18n/generated/messages.js'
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
    <section aria-label={m.digest_group_named({ group: scope.groupId })}>
      <Button size="sm" variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
        {m.group_digest_title({ group: scope.groupId })}
      </Button>
      {open &&
        (settings.isError ? (
          <p role="alert">{failureText(settings.error)}</p>
        ) : settings.data ? (
          settings.data.nextAt ? (
            <>
              <p>
                {m.next_schedule()}{' '}
                <time dateTime={new Date(settings.data.nextAt).toISOString()}>
                  {formatDateTime(settings.data.nextAt)}
                </time>
              </p>
              {(!operation || operation === 'cancel') && (
                <Button size="sm" disabled={change.isPending} onClick={() => change.mutate(null)}>
                  {m.cancel_daily_messages()}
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
                {m.my_line_user_id()}
                <Input
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  required
                  pattern="U[0-9a-fA-F]{32}"
                />
              </label>
              <label>
                {m.daily_digest_consent_record()}
                <Input
                  value={notice}
                  onChange={(e) => setNotice(e.target.value)}
                  required
                  maxLength={300}
                />
              </label>
              <Button type="submit" size="sm" disabled={change.isPending}>
                {m.enable_daily_messages()}
              </Button>
            </form>
          ) : (
            <p>{m.daily_messages_not_enabled()}</p>
          )
        ) : (
          <p role="status">{m.loading_schedule()}</p>
        ))}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </section>
  )
}

const labels = {
  get read() {
    return m.view()
  },
  get subscribe() {
    return m.enable_daily_messages()
  },
  cancel: '取消每日私訊',
}

/** Displays the source IDs for the three independently selectable subscription operations. */
export function DigestOperationChoices({
  operation,
  select,
}: {
  operation: DigestAction | undefined
  select(action: DigestAction): void
}) {
  return (
    <div
      className="flex flex-wrap gap-1"
      role="group"
      aria-label={m.digest_subscription_operations()}
    >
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
