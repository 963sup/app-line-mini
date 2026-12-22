import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'
import { resolveBlockIssue } from './repository-version-control-issue-source.service.ts'
import { collaborationEvent, collaborationEventId } from './repository-collaboration-event.event.ts'
import type { VersionState } from './repository-version-state.aggregate.ts'
import { initialIssueState } from './repository-issue.aggregate.ts'
import type { IssueCommentChange } from './repository-issue.aggregate.ts'
import type { Issue } from './repository-issue-detail.entity.ts'

type Content = Pick<
  Issue,
  'workflowStatus' | 'issueType' | 'issueFields' | 'body' | 'sourceDiscussionId' | 'sourceBlock'
> & {
  initialAssigneeId?: string
  initialMilestone?: number
  initialLabels?: Array<string>
  parentIssueId?: string
}
type Source = Pick<
  Issue,
  | 'repositoryId'
  | 'number'
  | 'createdBy'
  | 'createdAt'
  | 'updatedAt'
  | 'mentionedUserIds'
  | 'assigneeId'
  | 'collaborationRevision'
>
type Created = Source &
  Content &
  Pick<Issue, 'title' | 'contentRevision'> & { createIntentHash?: string }

export function issueCreationAccess(content: Content) {
  return content.sourceBlock ||
    content.issueFields ||
    content.issueType ||
    content.initialLabels ||
    content.initialMilestone ||
    content.workflowStatus
    ? 'write'
    : content.initialAssigneeId || content.parentIssueId
      ? 'triage'
      : 'read'
}

/** The ordered components of the existing creation receipt, including a pinned block when present. */
export function issueCreationIdentity(title: string, content: Content) {
  const block = content.sourceBlock
  return [
    title,
    content.body ?? '',
    content.sourceDiscussionId ?? '',
    ...(content.issueType || content.issueFields
      ? [
          JSON.stringify([
            content.issueType ?? null,
            content.issueFields?.map((x) => [x.field_id, x.value]) ?? [],
          ]),
        ]
      : []),
    ...(content.initialLabels ||
    content.initialMilestone ||
    content.workflowStatus ||
    content.parentIssueId
      ? [
          'issue-settings',
          JSON.stringify([
            content.initialLabels?.map((x) => x.toLowerCase()).sort(),
            content.initialMilestone,
            content.workflowStatus,
            content.parentIssueId,
          ]),
        ]
      : []),
    ...(content.initialAssigneeId ? ['assignee', content.initialAssigneeId] : []),
    ...(block ? [block.branch, block.commitId, block.documentId, block.blockId] : []),
  ]
}

export function resolveIssueCreationBlock(
  repositoryId: string,
  content: Content,
  state: VersionState | undefined,
) {
  if (
    !state ||
    state.repositoryId !== repositoryId ||
    !content.sourceBlock ||
    content.sourceDiscussionId
  )
    return
  return resolveBlockIssue(state, content.sourceBlock)
}

export function issueCreatedEvent(
  repositoryId: string,
  id: string,
  number: number,
  actorId: string,
  occurredAt: number,
  mentionedUserIds: ReadonlyArray<string>,
) {
  return collaborationEvent({
    type: 'issue.created',
    repositoryId,
    resourceKind: 'issue',
    resourceId: id,
    number,
    actorId,
    occurredAt,
    collaborationRevision: 1,
    mentionedUserIds,
    participantIds: [],
  })
}

/** Archive blocks new work, not exact receipt replay. Later edits must not replace the original audience. */
export function planIssueCreation(
  current: Created | undefined,
  target: { repositoryId: string; id: string; actorId: string; archived: boolean },
  title: string,
  content: Content,
  createIntentHash: string,
) {
  const { initialAssigneeId, initialLabels, initialMilestone, parentIssueId, ...fields } = content
  const { repositoryId, id, actorId } = target
  if (current) {
    const matches =
      current.createIntentHash !== undefined
        ? current.createIntentHash === createIntentHash
        : !initialLabels &&
          !initialMilestone &&
          !parentIssueId &&
          !content.workflowStatus &&
          !content.initialAssigneeId &&
          !content.issueFields &&
          !content.issueType &&
          !content.sourceBlock &&
          !current.sourceBlock &&
          current.title === title &&
          current.body === content.body &&
          current.sourceDiscussionId === content.sourceDiscussionId
    if (current.repositoryId !== repositoryId || !matches) return
    const revised = (current.collaborationRevision ?? 1) > 1 || (current.contentRevision ?? 1) > 1
    return {
      kind: 'replay' as const,
      eventId: revised ? collaborationEventId('issue', id, 1) : undefined,
      result(event?: {
        type: string
        repositoryId?: string
        resourceId?: string
        mentionedUserIds?: ReadonlyArray<string>
      }) {
        const mentions = !revised
          ? current.mentionedUserIds
          : event?.type === 'issue.created' &&
              event.repositoryId === repositoryId &&
              event.resourceId === id
            ? [...event.mentionedUserIds!]
            : undefined
        return {
          id,
          repositoryId,
          number: current.number,
          title,
          ...fields,
          createdBy: current.createdBy,
          createdAt: current.createdAt,
          updatedAt: current.createdAt,
          createIntentHash: current.createIntentHash,
          collaborationRevision: 1,
          ...(mentions?.length && { mentionedUserIds: mentions }),
          ...initialIssueState(),
          ...(initialAssigneeId && {
            assigneeId: initialAssigneeId,
            version: 2,
            collaborationRevision: 2,
          }),
        }
      },
    }
  }
  if (target.archived) return
  return {
    kind: 'create' as const,
    prepare(number: number, now: number, mentionedUserIds: Array<string>) {
      const issue = {
        repositoryId,
        number,
        title,
        ...fields,
        createdBy: actorId,
        createdAt: now,
        updatedAt: now,
        createIntentHash,
        collaborationRevision: 1,
        ...(mentionedUserIds.length ? { mentionedUserIds } : {}),
        ...initialIssueState(),
      }
      return {
        issue,
        event: issueCreatedEvent(repositoryId, id, number, actorId, now, mentionedUserIds),
      }
    },
  }
}

export function issueCommentAccess(command: IssueCommentChange) {
  return command.action === 'moderate-comment' ? 'write' : 'read'
}

/** Edits retain previous mentions, while the occurrence names only newly observed readers. */
export function issueCommentActivity(
  current: Pick<Issue, 'updatedAt' | 'mentionedUserIds'>,
  now: number,
  mentions: Array<string>,
) {
  return {
    updatedAt: Math.max(now, current.updatedAt ?? 0),
    mentionedUserIds: [...new Set([...(current.mentionedUserIds ?? []), ...mentions])],
  }
}

/** Replay precedes revision allocation and never resolves mentions or publishes a second occurrence. */
export function planIssueComment(
  current: Source,
  id: string,
  actorId: string,
  body: string,
  createBodyHash: string,
  prior?: { deleted?: boolean; createBodyHash: string },
) {
  if (prior)
    return prior.deleted || prior.createBodyHash !== createBodyHash
      ? undefined
      : { kind: 'replay' as const }
  const revision = current.collaborationRevision ?? 0
  if (!canAdvanceVersion(revision)) return
  const collaborationRevision = revision + 1
  return {
    kind: 'create' as const,
    prepare(now: number, mentions: Array<string>) {
      const activity = { collaborationRevision, ...issueCommentActivity(current, now, mentions) }
      const comment = {
        body,
        createBodyHash,
        version: 1,
        authorId: actorId,
        createdAt: now,
        collaborationRevision,
        ...(mentions.length ? { mentionedUserIds: mentions } : {}),
      }
      const event = collaborationEvent({
        type: 'issue.commented',
        repositoryId: current.repositoryId,
        resourceKind: 'issue',
        resourceId: id,
        number: current.number,
        actorId,
        occurredAt: now,
        collaborationRevision,
        mentionedUserIds: mentions,
        participantIds: [current.createdBy, current.assigneeId].filter(
          (value): value is string => !!value,
        ),
      })
      return { activity, comment, event }
    },
  }
}
