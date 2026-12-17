/** Current assignment is not evidence of access or permission. */
export type IssueAssignment = { assigneeId: string | null }

/** Compare a source assignment against a subject; callers must authorize the source separately. */
export function isAssignedTo(assignment: IssueAssignment, subject: string): boolean {
  return assignment.assigneeId === subject
}
