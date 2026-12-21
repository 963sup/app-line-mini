import { isAssignedTo } from './repository-issue-participants.service.ts'
import type { Issue } from './repository-issue-detail.entity.ts'

export const issueViews = ['all', 'assigned', 'created', 'mentioned', 'recent'] as const
export type IssueView = (typeof issueViews)[number]

/** Project only already readable Issues. Count before state filtering. Recent spans both states and includes both time bounds. */
export function selectIssueView(
  source: ReadonlyArray<Issue>,
  subject: string,
  list: { view: IssueView; term: string; closed: boolean },
  now: number,
) {
  const term = list.term.trim().toLocaleLowerCase()
  const cutoff = now - 7 * 24 * 60 * 60 * 1000
  const matching = source.filter((issue) => {
    if (term && !issue.title.toLocaleLowerCase().includes(term) && '#' + issue.number !== term)
      return false
    switch (list.view) {
      case 'assigned':
        return isAssignedTo(issue, subject)
      case 'created':
        return issue.createdBy === subject
      case 'mentioned':
        return issue.mentionedUserIds?.includes(subject)
      case 'recent':
        return issue.updatedAt !== undefined && issue.updatedAt >= cutoff && issue.updatedAt <= now
      default:
        return true
    }
  })
  const openCount = matching.filter((issue) => !issue.closeReason).length
  const issues = (
    list.view !== 'recent'
      ? matching.filter((issue) => Boolean(issue.closeReason) === list.closed)
      : matching
  ).sort((a, b) =>
    list.view === 'recent'
      ? (b.updatedAt ?? 0) - (a.updatedAt ?? 0) || b.number - a.number
      : a.number - b.number,
  )
  return { issues, openCount, closedCount: matching.length - openCount }
}
