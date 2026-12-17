import type { IssueAssignment } from './assignment.ts'

type ParticipationFacts = IssueAssignment & {
  createdBy?: string
  comments?: ReadonlyArray<{ authorId: string }>
}

/** Return distinct known participants in stable ID order. Participation does not grant access. */
export function listIssueParticipants<T extends ParticipationFacts>(issue: T) {
  const actors = [
    issue.createdBy,
    issue.assigneeId,
    ...(issue.comments ?? []).map((c) => c.authorId),
  ]
  return [
    ...new Set(actors.filter((id): id is string => typeof id === 'string' && id.length > 0)),
  ].sort()
}
