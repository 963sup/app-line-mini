import { useRepository } from '../repository-use-repository.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { readDetails } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/contribution/read-contribution-details.functions'
import { readSummary } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/contribution/read-contribution-summary.functions'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'

type Scope = { subject: string; profileId: string; year?: number }
type IssueLink = (issue: {
  ownerId: string
  repositoryId: string
  number: number
  title: string
}) => ReactNode

function ContributionIssues({
  scope,
  repositoryId,
  date,
  renderLink,
}: {
  scope: Scope
  repositoryId: string
  date: string
  renderLink: IssueLink
}) {
  const { sources, usePagedView } = useRepository()
  const query = usePagedView('profile', {
    queryKey: [...sources.contributions(scope), 'issues', repositoryId, date],
    initialPageParam: undefined as { time: number; id: string } | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const result = await readDetails({
        data: {
          profileId: scope.profileId,
          year: scope.year,
          repositoryId,
          date,
          after: pageParam,
        },
        signal,
      })
      if (result.status !== 'ok') throw result
      return result
    },
    getNextPageParam: (last) => last.next ?? undefined,
  })
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  if (query.isPending) return <p role="status">{m.loading_issues()}</p>
  return (
    <>
      <ul className="divide-y">
        {query.data.pages
          .flatMap((page) => page.rows)
          .map((issue) => (
            <li key={issue.id} className="py-1">
              {renderLink({ ...issue, repositoryId })}
            </li>
          ))}
      </ul>
      {query.hasNextPage && (
        <Button
          size="sm"
          variant="outline"
          type="button"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {m.show_more()}
        </Button>
      )}
    </>
  )
}

export function ProfileContributions({
  subject,
  profileId,
  renderLink,
}: {
  subject: string
  profileId: string
  renderLink: IssueLink
}) {
  const [year, setYear] = useState<number>()
  const [day, setDay] = useState('')
  const [opened, setOpened] = useState('')
  const scope = { subject, profileId, year }
  const { sources, useView } = useRepository()
  const query = useView('profile', {
    queryKey: [...sources.contributions(scope), 'summary'],
    queryFn: async ({ signal }) => {
      const result = await readSummary({ data: { profileId, year }, signal })
      if (result.status !== 'ok') throw result
      return result
    },
  })
  const now = new Date().getUTCFullYear()
  const daily = query.data?.daily ?? []
  const first = daily.at(0)
  const selected = daily.find((row) => row.date === day)
  const total = daily.reduce((sum, row) => sum + row.count, 0)
  const months = query.data?.months ?? []
  const repoCount = new Set(months.flatMap((month) => month.repositories.map((repo) => repo.id)))
    .size
  return (
    <section aria-label={m.issue_contributions()} className="grid min-w-0 grid-cols-1 gap-3">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">
          {year ? m.issues_created_year({ year }) : m.issues_created_recent()}
          {query.isSuccess ? ' · ' + total : ''}
        </h2>
        <NativeSelect
          aria-label={m.contribution_period()}
          value={year ?? ''}
          onChange={(e) => {
            setYear(e.target.value ? Number(e.target.value) : undefined)
            setDay('')
            setOpened('')
          }}
        >
          <NativeSelectOption value="">{m.past_year()}</NativeSelectOption>
          {Array.from({ length: now - 1970 + 1 }, (_, i) => now - i).map((value) => (
            <NativeSelectOption key={value}>{value}</NativeSelectOption>
          ))}
        </NativeSelect>
      </header>
      {query.isError ? (
        <p role="alert">{failureText(query.error)}</p>
      ) : query.isPending ? (
        <p role="status">{m.loading_contributions()}</p>
      ) : (
        <>
          <div className="min-w-0 overflow-x-auto">
            <div
              aria-hidden="true"
              className="grid w-max auto-cols-[0.75rem] grid-flow-col gap-1 px-1 text-xs text-muted-foreground"
            >
              {daily.map(({ date }, index) => {
                if (!date.endsWith('-01') && index !== 0) return null
                const week = Math.floor(
                  (index + (first ? new Date(first.date).getUTCDay() : 0)) / 7,
                )
                if (index === 0 && !date.endsWith('-01') && Number(date.slice(8)) > 24) return null
                return (
                  <span key={date} className="whitespace-nowrap" style={{ gridColumn: week + 1 }}>
                    {m.month_label({ month: Number(date.slice(5, 7)) })}
                  </span>
                )
              })}
            </div>
            <div
              className="grid w-max grid-flow-col grid-rows-7 gap-1 p-1"
              aria-label={m.daily_created_issues()}
            >
              {Array.from({ length: first ? new Date(first.date).getUTCDay() : 0 }, (_, i) => (
                <span key={i} />
              ))}
              {daily.map(({ date, count }) => (
                <Button
                  size="sm"
                  variant="ghost"
                  key={date}
                  type="button"
                  disabled={!count}
                  aria-label={m.date_issue_count({ date, count })}
                  title={m.date_issue_count({ date, count })}
                  aria-pressed={date === day}
                  onClick={() => {
                    setDay(day === date ? '' : date)
                    setOpened('')
                  }}
                  className={
                    'size-3 rounded-sm p-0 aria-pressed:outline ' +
                    (count === 0
                      ? 'bg-muted'
                      : count === 1
                        ? 'bg-primary/40'
                        : count < 5
                          ? 'bg-primary/70'
                          : 'bg-primary')
                  }
                />
              ))}
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            {m.contribution_range({
              from: first?.date ?? '',
              until: daily.at(-1)?.date ?? '',
              count: repoCount,
            })}
          </p>
          <h3 className="font-medium">{m.contribution_activity()}</h3>
          {day && (
            <Button
              size="sm"
              variant="outline"
              type="button"
              className="w-fit underline"
              onClick={() => {
                setDay('')
                setOpened('')
              }}
            >
              {m.show_full_contribution_period({ day })}
            </Button>
          )}
          {!total && <p>{m.no_visible_issue_contributions_period()}</p>}
          {months
            .filter(({ month }) => !day || day.startsWith(month))
            .map(({ month, repositories }) => (
              <section key={month}>
                <h4 className="text-sm font-medium">{month}</h4>
                {repositories.map((repo) => {
                  const count = selected ? (selected.repositories[repo.id] ?? 0) : repo.count
                  if (!count) return null
                  const date = day || month
                  const key = date + ':' + repo.id
                  return (
                    <div key={repo.id} className="border-b py-2">
                      <Button
                        size="sm"
                        type="button"
                        variant="ghost"
                        className="h-auto max-w-full py-1 text-left whitespace-normal [overflow-wrap:anywhere]"
                        aria-expanded={opened === key}
                        onClick={() => setOpened(opened === key ? '' : key)}
                      >
                        {m.created_issue_count_repo({ name: repo.name, count })}
                      </Button>
                      {opened === key && (
                        <ContributionIssues
                          scope={scope}
                          repositoryId={repo.id}
                          date={date}
                          renderLink={renderLink}
                        />
                      )}
                    </div>
                  )
                })}
              </section>
            ))}
        </>
      )}
    </section>
  )
}
