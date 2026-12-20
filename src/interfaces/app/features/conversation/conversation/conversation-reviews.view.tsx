import { refreshFamilies } from '../../../query/query-refresh.model'
import { formatDateTime } from '@/interfaces/app/i18n/i18n-formatting.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { conversationToolsKey } from '../conversation-query-keys.model'
import { useState } from 'react'
import type {
  Candidate,
  CandidateFields,
} from '../../../../../contexts/communication/contracts/channel-client.api'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'

type Review = {
  destination: string
  groupId: string
  resource: { kind: 'Repository'; id: string }
  policyId: string
  messageId: string
  candidate?: Candidate
  sources?: Array<{ id: string; text: string; at: number; author: string; label?: string }>
  sourceVersion: number
  text: string
}

type Decision = 'confirm' | 'edit' | 'reject'

function CandidateReview({
  row,
  pending,
  decide,
}: {
  row: Review & { candidate: Candidate }
  pending: boolean
  decide: (decision: Decision, fields?: CandidateFields) => void
}) {
  const c = row.candidate
  const [editing, setEditing] = useState(false)
  const [fields, setFields] = useState<CandidateFields>({
    kind: c.kind,
    title: c.title,
    date: c.date,
    assignee: c.assignee,
  })
  return (
    <>
      <strong>{c.title}</strong>
      <p>
        {{ event: m.schedule(), task: m.tasks(), announcement: m.announcements() }[c.kind]} ·{' '}
        {c.date ?? m.date_undecided()} · {c.assignee ?? m.assignee_undecided()}
      </p>
      <p>
        {m.source_group()} {row.groupId} · {row.resource.id}
      </p>
      <ul aria-label={m.source_message()}>
        {row.sources?.map((sourceMessage) => (
          <li key={sourceMessage.id}>
            <time dateTime={new Date(sourceMessage.at).toISOString()}>
              {formatDateTime(sourceMessage.at)}
            </time>
            　{sourceMessage.author}
            {sourceMessage.label && (
              <p>
                {sourceMessage.label} · {sourceMessage.id}
              </p>
            )}
            <blockquote>{sourceMessage.text}</blockquote>
          </li>
        ))}
      </ul>
      {editing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            decide('edit', fields)
          }}
        >
          <label>
            {m.type()}
            <NativeSelect
              className="w-full max-w-full"
              value={fields.kind}
              onChange={(e) =>
                setFields({ ...fields, kind: e.target.value as CandidateFields['kind'] })
              }
            >
              <NativeSelectOption value="task">{m.tasks()}</NativeSelectOption>
              <NativeSelectOption value="event">{m.schedule()}</NativeSelectOption>
              <NativeSelectOption value="announcement">{m.announcements()}</NativeSelectOption>
            </NativeSelect>
          </label>
          <label>
            {m.title()}
            <Input
              required
              maxLength={200}
              value={fields.title}
              onChange={(e) => setFields({ ...fields, title: e.target.value })}
            />
          </label>
          <label>
            {m.date()}
            <Input
              type="date"
              value={fields.date ?? ''}
              onChange={(e) => setFields({ ...fields, date: e.target.value || null })}
            />
          </label>
          <label>
            {m.assignee()}
            <Input
              maxLength={100}
              value={fields.assignee ?? ''}
              onChange={(e) => setFields({ ...fields, assignee: e.target.value || null })}
            />
          </label>
          <Button type="submit" disabled={pending}>
            {m.save_changes()}
          </Button>
          <Button type="button" onClick={() => setEditing(false)}>
            {m.cancel_changes()}
          </Button>
        </form>
      ) : (
        <>
          <Button disabled={pending} onClick={() => decide('confirm')}>
            {m.confirm()}
          </Button>
          <Button disabled={pending} onClick={() => setEditing(true)}>
            {m.edit()}
          </Button>
          <Button disabled={pending} onClick={() => decide('reject')}>
            {m.reject()}
          </Button>
        </>
      )}
    </>
  )
}
/** 通知頁只保存查詢結果；每次確認由來源交易重新核對版本。 */
export function ConversationReviews({ subject }: { subject: string }) {
  const client = useQueryClient()
  async function request(input: object) {
    const response = await fetch('/api/line/group-notifications', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...input, expectedSubject: subject }),
    })
    if (!response.ok) throw response
    return response
  }
  const queryKey = ['conversation.reviews', subject] as const
  const inbox = useQuery({
    queryKey,
    queryFn: async (): Promise<Array<Review>> =>
      (await (await request({ action: 'conversation-review-inbox' })).json()).reviews,
  })
  const confirm = useMutation({
    mutationFn: ({
      row,
      decision,
      fields,
    }: {
      row: Review
      decision: Decision
      fields?: CandidateFields
    }) => {
      const { destination, groupId, resource, policyId, messageId, sourceVersion } = row
      const scope = { destination, groupId, resource, policyId }
      return request(
        row.candidate
          ? {
              ...scope,
              action: 'conversation-review-candidate',
              candidateId: messageId,
              revision: sourceVersion,
              decision,
              fields,
            }
          : { ...scope, action: 'conversation-confirm', messageId, sourceVersion },
      )
    },
    onSettled: () => refreshFamilies(client, [queryKey, conversationToolsKey(subject)]),
  })
  if (inbox.isError) return <p role="alert">{failureText(inbox.error)}</p>
  if (!inbox.data?.length) return null
  return (
    <section aria-label={m.group_pending_review()}>
      <h2>{m.group_pending_review()}</h2>
      <ul>
        {inbox.data.map((row) => (
          <li key={row.policyId + ':' + row.messageId + ':' + row.sourceVersion}>
            {row.candidate ? (
              <CandidateReview
                row={{ ...row, candidate: row.candidate }}
                pending={confirm.isPending}
                decide={(decision, fields) => confirm.mutate({ row, decision, fields })}
              />
            ) : (
              <>
                {row.text}{' '}
                <Button
                  disabled={confirm.isPending}
                  onClick={() => confirm.mutate({ row, decision: 'confirm' })}
                >
                  {m.confirm()}
                </Button>
              </>
            )}
          </li>
        ))}
      </ul>
      {confirm.isError && <p role="alert">{failureText(confirm.error)}</p>}
    </section>
  )
}
