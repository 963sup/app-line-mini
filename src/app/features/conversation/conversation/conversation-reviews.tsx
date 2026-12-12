import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { conversationToolsKey } from '../query-keys'
import { useState } from 'react'
import type { Candidate, CandidateFields } from '@/contexts/conversation/contracts/client'
import { Input } from '@/shadcn/components/ui/input'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { failureText } from '@/app/feedback/failure-text'

type Review = {
  destination: string
  groupId: string
  resource: { kind: 'Repository'; id: string }
  policyId: string
  messageId: string
  candidate?: Candidate
  sources?: { id: string; text: string; at: number; author: string; label?: string }[]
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
        {{ event: '行程', task: '待辦', announcement: '公告' }[c.kind]} · {c.date ?? '日期未定'} ·{' '}
        {c.assignee ?? '負責人未定'}
      </p>
      <p>
        來源群組 {row.groupId} · {row.resource.id}
      </p>
      <ul aria-label="來源訊息">
        {row.sources?.map((m) => (
          <li key={m.id}>
            <time dateTime={new Date(m.at).toISOString()}>
              {new Date(m.at).toLocaleString('zh-TW')}
            </time>
            　{m.author}
            {m.label && (
              <p>
                {m.label} · {m.id}
              </p>
            )}
            <blockquote>{m.text}</blockquote>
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
            類型
            <NativeSelect
              className="w-full max-w-full"
              value={fields.kind}
              onChange={(e) =>
                setFields({ ...fields, kind: e.target.value as CandidateFields['kind'] })
              }
            >
              <NativeSelectOption value="task">待辦</NativeSelectOption>
              <NativeSelectOption value="event">行程</NativeSelectOption>
              <NativeSelectOption value="announcement">公告</NativeSelectOption>
            </NativeSelect>
          </label>
          <label>
            標題
            <Input
              required
              maxLength={200}
              value={fields.title}
              onChange={(e) => setFields({ ...fields, title: e.target.value })}
            />
          </label>
          <label>
            日期
            <Input
              type="date"
              value={fields.date ?? ''}
              onChange={(e) => setFields({ ...fields, date: e.target.value || null })}
            />
          </label>
          <label>
            負責人
            <Input
              maxLength={100}
              value={fields.assignee ?? ''}
              onChange={(e) => setFields({ ...fields, assignee: e.target.value || null })}
            />
          </label>
          <Button type="submit" disabled={pending}>
            儲存修改
          </Button>
          <Button type="button" onClick={() => setEditing(false)}>
            取消修改
          </Button>
        </form>
      ) : (
        <>
          <Button disabled={pending} onClick={() => decide('confirm')}>
            確認
          </Button>
          <Button disabled={pending} onClick={() => setEditing(true)}>
            編輯
          </Button>
          <Button disabled={pending} onClick={() => decide('reject')}>
            拒絕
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
  const inbox = useQuery({
    queryKey: ['conversation.reviews', subject],
    queryFn: async (): Promise<Review[]> =>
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
    onSettled: async () => {
      await Promise.all([
        inbox.refetch(),
        client.invalidateQueries({ queryKey: conversationToolsKey(subject) }),
      ])
    },
  })
  if (inbox.isError) return <p role="alert">{failureText(inbox.error)}</p>
  if (!inbox.data?.length) return null
  return (
    <section aria-label="群組待確認事項">
      <h2>群組待確認事項</h2>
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
                  確認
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
