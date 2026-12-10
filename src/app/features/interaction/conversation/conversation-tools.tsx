import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { addDays, format } from 'date-fns'
import { zhTW } from 'date-fns/locale'
import type { CandidateFields, ConversationItem } from '@/contexts/interaction/contracts/client'
import { Button } from '@/shadcn/components/ui/button'
import { DigestSettings } from './digest-settings'
import { Calendar } from '@/shadcn/components/ui/calendar'
import { failureText } from '@/app/feedback/failure-text'

const labels = {
  tasks: '待辦',
  calendar: '月曆',
  timeline: '時間軸',
  announcements: '公告',
  expenses: '報帳',
  reminders: '提醒',
  attachments: '群組附件',
} as const
type View = keyof typeof labels
type Row = {
  item: ConversationItem | CandidateFields
  sourceId: string
  at: number
  groupId: string
  destination: string
  origin: 'message' | 'candidate'
  policyId: string
  itemId: string
  sourceVersion: number
  completedAt: number | null
  repositoryId: string
}

function day(row: Row) {
  return 'date' in row.item && row.item.date ? row.item.date : format(row.at, 'yyyy-MM-dd')
}

/** 日期是業務日曆日。從使用者的今天起算，可跨月份及日光節約時間。 */
function upcomingAgenda(scheduled: Row[], today: Date) {
  const start = format(today, 'yyyy-MM-dd')
  const end = format(addDays(today, 90), 'yyyy-MM-dd')
  return scheduled
    .filter((row) => day(row) >= start && day(row) < end)
    .sort((a, b) => day(a).localeCompare(day(b)) || a.at - b.at)
}

/** 各工具共用已確認來源；月曆依行程日、時間軸依事項日排列。 */
export function ConversationTools({ view, subject }: { view: View; subject: string }) {
  const [selected, setSelected] = useState(() => new Date())
  const [agenda, setAgenda] = useState(false)
  const [closed, setClosed] = useState(false)
  const client = useQueryClient()
  const complete = useMutation({
    mutationFn: async (row: Row) => {
      const response = await fetch('/api/line/group-notifications', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          action: 'conversation-complete-item',
          expectedSubject: subject,
          resource: { kind: 'Repository', id: row.repositoryId },
          groupId: row.groupId,
          destination: row.destination,
          policyId: row.policyId,
          itemId: row.itemId,
          origin: row.origin,
          sourceVersion: row.sourceVersion,
        }),
      })
      if (!response.ok) throw response
    },
    onSettled: () =>
      client.invalidateQueries({ queryKey: ['interaction.conversation-tools', subject] }),
  })
  const track = view === 'tasks' || view === 'reminders'
  const includeDigestGroups = view === 'reminders'
  const query = useQuery({
    queryKey: ['interaction.conversation-tools', subject, includeDigestGroups],
    enabled: !!subject,
    queryFn: async (): Promise<{
      items: Row[]
      digestGroups?: Pick<Row, 'groupId' | 'repositoryId' | 'destination' | 'policyId'>[]
    }> => {
      const response = await fetch('/api/line/group-notifications', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          action: 'conversation-tools',
          expectedSubject: subject,
          includeDigestGroups,
        }),
      })
      if (!response.ok) throw response
      return response.json()
    },
  })
  const items = query.data?.items ?? []
  const kinds = {
    tasks: 'task',
    announcements: 'announcement',
    expenses: 'expense',
    reminders: 'reminder',
    attachments: 'attachment',
  } as const
  const scheduled = items.filter((row) => 'date' in row.item && !!row.item.date)
  const rows =
    view === 'calendar'
      ? agenda
        ? upcomingAgenda(scheduled, new Date())
        : scheduled.filter((row) => day(row) === format(selected, 'yyyy-MM-dd'))
      : view === 'timeline'
        ? [...items].sort((a, b) => day(b).localeCompare(day(a)) || b.at - a.at)
        : items.filter(
            (row) =>
              row.item.kind === kinds[view] && (!track || (row.completedAt != null) === closed),
          )
  return (
    <section className="grid gap-3">
      <h1>{labels[view]}</h1>
      {view === 'reminders' &&
        query.data?.digestGroups?.map((row) => (
          <DigestSettings key={row.policyId} subject={subject} scope={row} />
        ))}
      {track && (
        <Button
          variant="outline"
          size="sm"
          className="justify-self-start"
          aria-pressed={closed}
          onClick={() => setClosed(!closed)}
        >
          查看已結案
        </Button>
      )}
      {complete.isError && <p role="alert">{failureText(complete.error)}</p>}
      {view === 'calendar' && (
        <Button
          className="justify-self-start"
          variant="outline"
          size="sm"
          aria-pressed={agenda}
          onClick={() => setAgenda(!agenda)}
        >
          未來 90 天議程
        </Button>
      )}
      {view === 'calendar' && !agenda && (
        <Calendar
          locale={zhTW}
          mode="single"
          required
          selected={selected}
          onSelect={setSelected}
          modifiers={{ scheduled: scheduled.map((row) => new Date(day(row) + 'T12:00:00')) }}
          modifiersClassNames={{ scheduled: 'underline font-bold' }}
        />
      )}
      {!subject ? (
        <p>請先登入。</p>
      ) : query.isPending ? (
        <p role="status">載入中…</p>
      ) : query.isError ? (
        <p role="alert">{failureText(query.error)}</p>
      ) : rows.length ? (
        <ul className="resource-list">
          {rows.map((row) => (
            <li className="resource-list-row" key={row.sourceId}>
              {'date' in row.item && row.item.date === null ? (
                <span>日期未定</span>
              ) : (
                <time dateTime={day(row)}>{day(row)}</time>
              )}
              　{row.item.title}
              {'assignee' in row.item && row.item.assignee ? ' · ' + row.item.assignee : ''}
              {track && !closed && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={complete.isPending}
                  onClick={() => complete.mutate(row)}
                >
                  結案
                </Button>
              )}
              {row.completedAt != null && <span>已結案</span>}
              {row.item.kind === 'expense' && ' · ' + row.item.currency + ' ' + row.item.amount}
            </li>
          ))}
        </ul>
      ) : (
        <p>目前沒有符合的已確認事項。</p>
      )}
    </section>
  )
}
