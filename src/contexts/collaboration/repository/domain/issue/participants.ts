type ParticipationFacts = {
  assigneeId: string | null
  createdBy?: string
  comments?: ReadonlyArray<{ authorId: string }>
}

/** Return distinct known participants in stable ID order. Participation does not grant access. */
export function listIssueParticipants(issue: ParticipationFacts) {
  const actors = [
    issue.createdBy,
    issue.assigneeId,
    ...(issue.comments ?? []).map((c) => c.authorId),
  ]
  return [
    ...new Set(actors.filter((id): id is string => typeof id === 'string' && id.length > 0)),
  ].sort()
}

/** An assignment selects from the caller's readable set. It grants no access. */
export function isAssignedTo(issue: Pick<ParticipationFacts, 'assigneeId'>, subject: string) {
  return issue.assigneeId === subject
}
