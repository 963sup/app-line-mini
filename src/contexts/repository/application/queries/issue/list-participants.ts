import type { Issue } from '../../../contracts/index.ts'

export function listIssueParticipants(issue: Pick<Issue, 'createdBy' | 'assigneeId' | 'comments'>) {
  const actors = [
    issue.createdBy,
    issue.assigneeId,
    ...(issue.comments ?? []).map((c) => c.authorId),
  ]
  return [
    ...new Set(actors.filter((id): id is string => typeof id === 'string' && id.length > 0)),
  ].sort()
}
