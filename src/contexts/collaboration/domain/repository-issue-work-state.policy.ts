import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'
import { collaborationEvent } from './repository-collaboration-event.event.ts'
import { changeIssue } from './repository-issue.aggregate.ts'
import type { IssueChange, IssueClosed } from './repository-issue.aggregate.ts'
import type { Issue, IssueLocalTimelineChange } from './repository-issue-detail.entity.ts'

type IssueFacts = Pick<
  Issue,
  | 'repositoryId'
  | 'number'
  | 'version'
  | 'assigneeId'
  | 'closeReason'
  | 'createdBy'
  | 'collaborationRevision'
  | 'updatedAt'
>
type Target = { repositoryId: string; issueId: string; actorId: string; expectedNumber?: number }

/** A local number never identifies an issue outside its repository. */
export function matchesIssueTarget(
  current: Pick<IssueFacts, 'repositoryId' | 'number'>,
  repositoryId: string,
  expectedNumber?: number,
) {
  return (
    current.repositoryId === repositoryId &&
    (expectedNumber === undefined || current.number === expectedNumber)
  )
}

/** The source must confirm the requested role in this attempt. Archived repositories reject changes. */
export function canChangeIssue(repository: { archived: boolean } | undefined) {
  return !!repository && !repository.archived
}

/** Check the namespace and both revision limits before requesting any assignee facts. */
export function planIssueChange(
  current: IssueFacts,
  target: Target,
  version: number,
  command: IssueChange,
) {
  if (!matchesIssueTarget(current, target.repositoryId, target.expectedNumber)) return
  const state = changeIssue(
    { version: current.version, assigneeId: current.assigneeId, closeReason: current.closeReason },
    version,
    command,
  )
  if (!state) return
  const recipient = command.action === 'assign' ? command.assigneeId : null
  const publishes =
    command.action !== 'classify' &&
    (command.action !== 'assign' || (recipient !== null && recipient !== current.assigneeId))
  const previous = current.collaborationRevision ?? 0
  if (publishes && !canAdvanceVersion(previous)) return
  const revision = publishes ? previous + 1 : undefined
  let timeline: IssueLocalTimelineChange | undefined
  if (command.action === 'reopen') timeline = { type: 'issue.reopened' }
  if (command.action === 'assign' && current.assigneeId && current.assigneeId !== recipient)
    timeline = { type: 'issue.unassigned', recipientId: current.assigneeId }
  // Reopening shares the monotonic work timestamp. Only new assignments and closures
  // take a separate occurrence timestamp after reauthorization.
  const needsOccurrenceTime = publishes && command.action !== 'reopen'
  return { current, target, state, command, recipient, revision, timeline, needsOccurrenceTime }
}

type Plan = NonNullable<ReturnType<typeof planIssueChange>>

/** Reassigning to the same user still requires a live account and source read access.
 * Unassignment and unchanged assignments advance work state but emit no collaboration event.
 */
export function acceptIssueChange(
  plan: Plan,
  candidate: { id: string; exists: boolean; readable: boolean } | undefined,
  observedAt: number,
  occurredAt: number,
  eventId: (parts: ReadonlyArray<string>) => string,
) {
  const { current, target, state, command, recipient, revision, timeline } = plan
  if (
    recipient !== null &&
    (!candidate || candidate.id !== recipient || !candidate.exists || !candidate.readable)
  )
    return
  const updatedAt = Math.max(observedAt, current.updatedAt ?? 0)
  const patch = {
    ...state,
    updatedAt,
    ...(revision !== undefined && { collaborationRevision: revision }),
  }
  if (revision === undefined) return { patch, timeline, published: undefined }
  const { issueId, repositoryId, actorId } = target
  const { version } = state
  const common = { repositoryId, actorId, collaborationRevision: revision }
  if (command.action === 'assign') {
    if (recipient === null) return
    const published = {
      type: 'issue.assigned',
      id: eventId([issueId, String(version), recipient]),
      ...common,
      issueId,
      version,
      recipientId: recipient,
      occurredAt,
    } as const
    return { patch, timeline, published }
  }
  const participantIds = [current.createdBy, current.assigneeId].filter((id): id is string => !!id)
  const number = current.number
  if (command.action === 'close') {
    const published = {
      type: 'issue.closed',
      id: eventId([issueId, String(version)]),
      ...common,
      issueId,
      number,
      version,
      occurredAt,
      reason: command.reason,
      participantIds,
    } satisfies IssueClosed
    return { patch, timeline, published }
  }
  const published = collaborationEvent({
    type: 'issue.reopened',
    ...common,
    resourceKind: 'issue',
    resourceId: issueId,
    number,
    occurredAt: updatedAt,
    mentionedUserIds: [],
    participantIds,
  })
  return { patch, timeline, published }
}

/** Account removal must release every current assignment or none. No collaboration occurrence is emitted. */
export function releaseIssueAssignments(versions: ReadonlyArray<number>) {
  const changes: Array<{ assigneeId: null; version: number }> = []
  for (const version of versions) {
    if (!canAdvanceVersion(version)) return
    changes.push({ assigneeId: null, version: version + 1 })
  }
  return changes
}
