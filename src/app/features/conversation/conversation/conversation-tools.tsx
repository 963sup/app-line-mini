import * as m from '@/app/i18n/generated/messages.js'
import { conversationToolsKey } from '../query-keys'
import { lazy, Suspense, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { addDays, format } from 'date-fns'
import type { CandidateFields, ConversationItem } from '@/contexts/conversation/contracts/client'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import type { DigestAction } from './digest-settings'
import { failureText } from '@/app/feedback/failure-text'

const DigestSettings = lazy(async () => ({
  default: (await import('./digest-settings')).DigestSettings,
}))
const DigestOperationChoices = lazy(async () => ({
  default: (await import('./digest-settings')).DigestOperationChoices,
}))
const ExpenseEvidenceForm = lazy(async () => ({
  default: (await import('./expense-evidence-form')).ExpenseEvidenceForm,
}))
const ConversationCalendar = lazy(() => import('./conversation-calendar'))

const labels = {
  get tasks() {
    return m.tasks()
  },
  get calendar() {
    return m.label_calendar()
  },
  get timeline() {
    return m.label_timeline()
  },
  get announcements() {
    return m.announcements()
  },
  get expenses() {
    return m.label_group_chat_expense_claims()
  },
  get reminders() {
    return m.reminders()
  },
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
  expense?: { id: string; ownerId: string; state: keyof typeof expenseLabels }
}

const expenseLabels = {
  get 'awaiting-evidence'() {
    return m.label_awaiting_evidence()
  },
  get pending() {
    return m.pending_review()
  },
  get approved() {
    return m.approved()
  },
  get rejected() {
    return m.rejected()
  },
} as const

type ToolAction =
  | {
      action:
        | 'conversation-complete-item'
        | 'conversation-cancel-arrangement'
        | 'conversation-withdraw-announcement'
    }
  | { action: 'conversation-change-date'; date: string | null; expectedDate: string | null }
  | { action: 'conversation-submit-expense'; evidence: { fileId: string; revisionId: string } }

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
export function ConversationTools({
  view,
  subject,
  renderEvidencePicker,
  onChanged,
  children,
  digestOperation,
}: {
  view: View
  subject: string
  children?: ReactNode
  digestOperation?: DigestAction
  onChanged?: () => void | Promise<unknown>
  renderEvidencePicker?: (repositoryId: string) => ReactNode
}) {
  const [selected, setSelected] = useState(() => new Date())
  const [agenda, setAgenda] = useState(false)
  const [closed, setClosed] = useState(false)
  const [dateDraft, setDateDraft] = useState<{
    id: string
    date: string
    expectedDate: string | null
  }>()
  const client = useQueryClient()
  const change = useMutation({
    mutationFn: async ({ row, command }: { row: Row; command: ToolAction }) => {
      const response = await fetch('/api/line/group-notifications', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...command,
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
    onSuccess: () => setDateDraft(undefined),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: conversationToolsKey(subject) }),
        onChanged?.(),
      ]),
  })
  const track = view === 'tasks' || view === 'reminders'
  const includeDigestGroups = view === 'reminders'
  const query = useQuery({
    queryKey: [...conversationToolsKey(subject), includeDigestGroups],
    enabled: !!subject,
    queryFn: async ({
      signal,
    }): Promise<{
      items: Row[]
      digestGroups?: Pick<Row, 'groupId' | 'repositoryId' | 'destination' | 'policyId'>[]
    }> => {
      const response = await fetch('/api/line/group-notifications', {
        method: 'POST',
        signal,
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
  if (digestOperation)
    return (
      <>
        {query.isPending && <p role="status">{m.loading_actionable_groups()}</p>}
        {query.isError && <p role="alert">{failureText(query.error)}</p>}
        {query.isSuccess && !query.data.digestGroups?.length && (
          <p>{m.no_actionable_group_digest()}</p>
        )}
        {query.data?.digestGroups?.map((row) => (
          <Suspense key={row.policyId} fallback={<p role="status">{m.loading_group_summary()}</p>}>
            <DigestSettings subject={subject} scope={row} operation={digestOperation} />
          </Suspense>
        ))}
      </>
    )
  const kinds = {
    tasks: 'task',
    announcements: 'announcement',
    expenses: 'expense',
    reminders: 'reminder',
  } as const
  const undated = items.filter(
    (row) => row.item.kind === 'event' && 'date' in row.item && row.item.date === null,
  )
  const scheduled = items.filter((row) => 'date' in row.item && !!row.item.date)
  const rows =
    view === 'calendar'
      ? [
          ...(agenda
            ? upcomingAgenda(scheduled, new Date())
            : scheduled.filter((row) => day(row) === format(selected, 'yyyy-MM-dd'))),
          ...undated,
        ]
      : view === 'timeline'
        ? [...items].sort((a, b) => day(b).localeCompare(day(a)) || b.at - a.at)
        : items.filter(
            (row) =>
              row.item.kind === kinds[view] && (!track || (row.completedAt != null) === closed),
          )
  return (
    <section className="grid gap-3">
      {view === 'timeline' || view === 'expenses' ? (
        <h2>{labels[view]}</h2>
      ) : (
        <h1>{labels[view]}</h1>
      )}
      {children}
      {view === 'reminders' &&
        query.data?.digestGroups?.map((row) => (
          <Suspense key={row.policyId} fallback={<p role="status">{m.loading_group_summary()}</p>}>
            <DigestSettings subject={subject} scope={row} />
          </Suspense>
        ))}
      {track && (
        <Button
          variant="outline"
          size="sm"
          className="justify-self-start"
          aria-pressed={closed}
          onClick={() => setClosed(!closed)}
        >
          {m.view_resolved()}
        </Button>
      )}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
      {view === 'calendar' && (
        <Button
          className="justify-self-start"
          variant="outline"
          size="sm"
          aria-pressed={agenda}
          onClick={() => setAgenda(!agenda)}
        >
          {m.next_90_days_agenda()}
        </Button>
      )}
      {view === 'calendar' && !agenda && (
        <Suspense fallback={<p role="status">{m.loading_calendar()}</p>}>
          <ConversationCalendar
            selected={selected}
            onSelect={setSelected}
            scheduled={scheduled.map((row) => new Date(day(row) + 'T12:00:00'))}
          />
        </Suspense>
      )}
      {!subject ? (
        <p>{m.sign_in_required()}</p>
      ) : query.isPending ? (
        <p role="status">{m.loading()}</p>
      ) : query.isError ? (
        <p role="alert">{failureText(query.error)}</p>
      ) : rows.length ? (
        <ul className="resource-list">
          {rows.map((row) => (
            <li className="resource-list-row" key={row.sourceId}>
              {('date' in row.item && row.item.date === null) ||
              (row.item.kind === 'task' && !('date' in row.item)) ? (
                <span>{m.date_undecided()}</span>
              ) : (
                <time dateTime={day(row)}>{day(row)}</time>
              )}
              　{row.item.title}
              {'assignee' in row.item && row.item.assignee ? ' · ' + row.item.assignee : ''}
              {track && !closed && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={change.isPending}
                  onClick={() =>
                    change.mutate({ row, command: { action: 'conversation-complete-item' } })
                  }
                >
                  {m.close_issue()}
                </Button>
              )}
              {row.completedAt != null && <span>{m.resolved()}</span>}
              {row.completedAt == null &&
                ((view === 'tasks' && row.item.kind === 'task') ||
                  (view === 'calendar' && row.item.kind === 'event') ||
                  (view === 'reminders' && row.item.kind === 'reminder')) &&
                (dateDraft?.id === row.sourceId ? (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault()
                      const { date, expectedDate } = dateDraft
                      change.mutate({
                        row,
                        command: {
                          action: 'conversation-change-date',
                          date: date || null,
                          expectedDate,
                        },
                      })
                    }}
                  >
                    <label>
                      {m.schedule_date()}{' '}
                      <Input
                        type="date"
                        required={row.item.kind === 'reminder'}
                        value={dateDraft.date}
                        onChange={(event) =>
                          setDateDraft({ ...dateDraft, date: event.target.value })
                        }
                      />
                    </label>
                    <Button size="sm" type="submit" disabled={change.isPending}>
                      {m.save_date()}
                    </Button>
                    <Button
                      size="sm"
                      type="button"
                      variant="outline"
                      onClick={() => setDateDraft(undefined)}
                    >
                      {m.back()}
                    </Button>
                  </form>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={change.isPending}
                    onClick={() => {
                      const date = 'date' in row.item ? row.item.date : null
                      setDateDraft({ id: row.sourceId, date: date ?? '', expectedDate: date })
                    }}
                  >
                    {m.change_date()}
                  </Button>
                ))}
              {((row.item.kind === 'event' && view === 'calendar') ||
                (row.item.kind === 'reminder' &&
                  view === 'reminders' &&
                  row.completedAt == null)) && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={change.isPending}
                  onClick={() =>
                    change.mutate({ row, command: { action: 'conversation-cancel-arrangement' } })
                  }
                >
                  {m.cancel_schedule()}
                </Button>
              )}
              {row.item.kind === 'announcement' && view === 'announcements' && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={change.isPending}
                  onClick={() =>
                    change.mutate({
                      row,
                      command: { action: 'conversation-withdraw-announcement' },
                    })
                  }
                >
                  {m.withdraw_announcement()}
                </Button>
              )}
              {row.item.kind === 'expense' && (
                <>
                  {' · ' + row.item.currency + ' ' + row.item.amount}
                  {' · ' + expenseLabels[row.expense?.state ?? 'awaiting-evidence']}
                  {view === 'expenses' &&
                    renderEvidencePicker &&
                    (!row.expense || row.expense.state === 'awaiting-evidence') && (
                      <Suspense fallback={<p role="status">{m.loading_evidence_operations()}</p>}>
                        <ExpenseEvidenceForm
                          evidencePicker={renderEvidencePicker(row.repositoryId)}
                          pending={change.isPending}
                          submit={(evidence) =>
                            change.mutate({
                              row,
                              command: { action: 'conversation-submit-expense', evidence },
                            })
                          }
                        />
                      </Suspense>
                    )}
                </>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>{m.no_matching_confirmed_items()}</p>
      )}
    </section>
  )
}

/** Selects a subscription operation before reading the existing source-authorized groups. */
export function ConversationDigestOperations({ subject }: { subject: string }) {
  const [operation, setOperation] = useState<DigestAction>()
  return (
    <>
      <Suspense fallback={<p role="status">{m.loading_group_digest_operations()}</p>}>
        <DigestOperationChoices operation={operation} select={setOperation} />
      </Suspense>
      {operation && (
        <ConversationTools
          key={operation}
          subject={subject}
          view="reminders"
          digestOperation={operation}
        />
      )}
    </>
  )
}
