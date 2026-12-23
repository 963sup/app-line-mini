import * as msg from '@/interfaces/app/i18n/generated/messages.js'
import { formatDateTime } from '@/interfaces/app/i18n/i18n-formatting.model'
import { CircleCheck, CircleDot, CircleSlash } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import type {
  CloseReason,
  Issue,
} from '../../../../../contexts/collaboration/contracts/repository-client.api'

export const issueCloseLabels = {
  completed: msg.issue_completed,
  not_planned: msg.issue_not_planned,
  duplicate: msg.duplicate,
} satisfies Record<CloseReason, () => string>

const activityDate = (value: number) =>
  formatDateTime(value, { dateStyle: 'medium', timeStyle: 'short' })

export function IssueRows({
  issues,
  showActivityDate,
  renderIssueLink,
  actions,
  resetChange,
  isError,
  error,
}: {
  issues: Array<Issue>
  showActivityDate: boolean
  renderIssueLink?: (number: number) => ReactNode
  actions: (issue: Issue) => ReactNode
  resetChange: () => void
  isError: boolean
  error: unknown
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [showAll, setShowAll] = useState(false)
  const [expandedIssueId, expandIssue] = useState<string>()
  const windowed = issues.length > 60 && !showAll
  const virtual = useVirtualizer({
    count: issues.length,
    getScrollElement: () => scrollRef.current,
    getItemKey: useCallback((index: number) => issues[index].id, [issues]),
    estimateSize: () => 76,
    overscan: 6,
    enabled: windowed,
    // Expanded rows can resize while scrolling. Measure in the browser frame.
    useAnimationFrameWithResizeObserver: true,
  })
  const virtualRows = windowed ? virtual.getVirtualItems() : undefined
  return (
    <>
      {issues.length > 60 && (
        <Button size="sm" variant="outline" onClick={() => setShowAll(!showAll)}>
          {showAll ? msg.use_scrollable_list() : msg.show_full_list()}
        </Button>
      )}
      <div
        className="resource-list"
        hidden={issues.length === 0}
        ref={scrollRef}
        style={windowed ? { maxHeight: '65vh', overflowY: 'auto' } : undefined}
      >
        <ul style={windowed ? { height: virtual.getTotalSize(), position: 'relative' } : undefined}>
          {(virtualRows ?? issues).map((_, position) => {
            const item = virtualRows?.[position]
            const index = item?.index ?? position
            const issue = issues[index]
            const expanded = issue.id === expandedIssueId
            const status = issue.closeReason ? issueCloseLabels[issue.closeReason]() : msg.open()
            const StatusIcon = !issue.closeReason
              ? CircleDot
              : issue.closeReason === 'completed'
                ? CircleCheck
                : CircleSlash
            return (
              <li
                key={issue.id}
                data-index={index}
                ref={windowed ? virtual.measureElement : undefined}
                aria-posinset={index + 1}
                aria-setsize={issues.length}
                style={
                  item
                    ? {
                        position: 'absolute',
                        top: 0,
                        insetInline: 0,
                        transform: 'translateY(' + item.start + 'px)',
                      }
                    : undefined
                }
                className="issue-row resource-list-row"
              >
                <div className="issue-row-summary">
                  <Button
                    variant="ghost"
                    className="issue-row-toggle h-auto min-h-11 min-w-0 items-start px-0 py-1 whitespace-normal"
                    type="button"
                    aria-label={`#${issue.number} ${issue.title} · ${status}`}
                    aria-expanded={expanded}
                    onClick={() => {
                      expandIssue(expanded ? undefined : issue.id)
                      resetChange()
                    }}
                  >
                    <StatusIcon
                      aria-hidden="true"
                      className="issue-state-icon"
                      data-state={issue.closeReason ?? 'open'}
                    />
                    <span className="issue-row-text">
                      <span className="issue-row-title">{issue.title}</span>
                      <span className="issue-row-meta">
                        <span>
                          #{issue.number} · {status}
                        </span>
                        {showActivityDate && issue.updatedAt !== undefined && (
                          <time dateTime={new Date(issue.updatedAt).toISOString()}>
                            {msg.updated_at({ date: activityDate(issue.updatedAt) })}
                          </time>
                        )}
                      </span>
                    </span>
                  </Button>
                  {renderIssueLink?.(issue.number)}
                </div>
                {expanded && (
                  <div className="issue-row-expanded">
                    {issue.body && <p className="whitespace-pre-wrap">{issue.body}</p>}
                    {isError && <p role="alert">{failureText(error)}</p>}
                    {actions(issue)}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </>
  )
}
