import { publicUser } from './repository-projection.schema.ts'
import { issueCloseReasons } from '../domain/repository-issue.aggregate.ts'
import type { Issue } from '../domain/repository-issue-detail.entity.ts'
import * as v from 'valibot'
import { commentMetadata } from './repository-comment-history.schema.ts'

const closeReason = v.picklist(issueCloseReasons)
const timelineBase = { id: v.string(), actorId: v.optional(v.string()), occurredAt: v.number() }
const labelFact = { ...timelineBase, labelId: v.string(), labelName: v.string() }
const milestoneFact = {
  ...timelineBase,
  milestoneId: v.string(),
  milestoneName: v.optional(v.string()),
}
/** Issue 讀取與異動共用的相容輸出，歷史留言時間可未知。 */
const issue = v.object({
  id: v.pipe(v.string(), v.nonEmpty(), v.maxLength(1500)),
  repositoryId: v.string(),
  number: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  workflowStatus: v.optional(v.picklist(['Draft', 'Backlog', 'Todo', 'In progress', 'In review'])),
  issueType: v.optional(v.string()),
  issueFields: v.optional(
    v.array(v.object({ field_id: v.string(), value: v.union([v.number(), v.string()]) })),
  ),
  title: v.string(),
  participants: v.optional(v.array(v.string())),
  comments: v.optional(
    v.array(
      v.object({
        id: v.string(),
        body: v.string(),
        authorId: v.string(),
        ...commentMetadata,
      }),
    ),
  ),
  timelineEvents: v.optional(
    v.array(
      v.variant('type', [
        v.object({ ...timelineBase, type: v.literal('issue.reopened') }),
        v.object({
          ...timelineBase,
          type: v.literal('issue.edited'),
          contentRevision: v.number(),
          titleChanged: v.boolean(),
          bodyChanged: v.boolean(),
          metadataChanged: v.optional(v.boolean()),
        }),
        v.object({ ...timelineBase, type: v.literal('issue.unassigned'), recipientId: v.string() }),
        v.object({ ...labelFact, type: v.literal('issue.labeled') }),
        v.object({ ...labelFact, type: v.literal('issue.unlabeled') }),
        v.object({ ...milestoneFact, type: v.literal('issue.milestoned') }),
        v.object({ ...milestoneFact, type: v.literal('issue.demilestoned') }),
        v.object({
          type: v.literal('issue.assigned'),
          ...timelineBase,
          recipientId: v.string(),
        }),
        v.object({
          type: v.literal('issue.closed'),
          ...timelineBase,
          reason: closeReason,
        }),
      ]),
    ),
  ),
  body: v.optional(v.string()),
  contentRevision: v.optional(v.number()),
  canEditContent: v.optional(v.boolean()),
  contentHistory: v.optional(
    v.array(
      v.object({
        revision: v.number(),
        title: v.string(),
        body: v.string(),
        replacedBy: v.string(),
        replacedAt: v.number(),
      }),
    ),
  ),
  sourceBlock: v.optional(
    v.object({
      branch: v.string(),
      commitId: v.string(),
      documentId: v.string(),
      blockId: v.string(),
    }),
  ),
  sourceDiscussionId: v.optional(v.string()),
  createdBy: v.optional(v.string()),
  createdAt: v.optional(v.number()),
  updatedAt: v.optional(v.number()),
  mentionedUserIds: v.optional(v.array(v.string())),
  relations: v.optional(
    v.array(
      v.object({
        kind: v.picklist(['blocks', 'sub-issue']),
        incoming: v.boolean(),
        closeReason: v.optional(v.nullable(closeReason)),
        repositoryId: v.string(),
        ownerId: v.string(),
        number: v.number(),
        title: v.string(),
      }),
    ),
  ),
  evidence: v.optional(
    v.array(
      v.object({
        fileId: v.string(),
        revisionId: v.string(),
        version: v.number(),
        title: v.string(),
      }),
    ),
  ),
  assigneeId: v.nullable(v.string()),
  duplicateIssueId: v.optional(v.nullable(v.string())),
  closeReason: v.nullable(closeReason),
  version: v.number(),
}) satisfies v.GenericSchema<unknown, Omit<Issue, 'collaborationRevision'>>
const failure = v.object({
  message: v.string(),
  status: v.picklist(['forbidden', 'unauthenticated', 'not-found', 'invalid', 'conflict']),
})
export const issueCommentOutput = v.union([
  v.object({ status: v.literal('ok'), issue }),
  v.omit(failure, ['message']),
])

const issueResource = v.object({
  ...v.omit(issue, ['comments', 'workflowStatus', 'duplicateIssueId']).entries,
  duplicate_issue_id: v.optional(v.nullable(v.string())),
  workflow_status: v.optional(v.string()),
  node_id: v.string(),
  type: v.nullable(v.string()),
  issue_field_values: v.array(
    v.object({ field_id: v.string(), value: v.union([v.number(), v.string()]) }),
  ),
  state: v.picklist(['open', 'closed']),
  state_reason: v.nullable(closeReason),
  url: v.string(),
  html_url: v.string(),
  repository_url: v.string(),
  comments_url: v.string(),
  events_url: v.string(),
  labels_url: v.string(),
  closed_at: v.nullable(v.string()),
  user: v.nullable(publicUser),
  assignee: v.nullable(publicUser),
  created_at: v.string(),
  updated_at: v.string(),
  comments: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  locked: v.boolean(),
  labels: v.array(
    v.object({
      id: v.pipe(v.string(), v.nonEmpty(), v.maxLength(1500)),
      node_id: v.string(),
      url: v.string(),
      name: v.string(),
      description: v.string(),
      color: v.string(),
    }),
  ),
  milestone: v.nullable(
    v.object({
      id: v.pipe(v.string(), v.nonEmpty(), v.maxLength(1500)),
      node_id: v.string(),
      url: v.string(),
      number: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
      title: v.string(),
      description: v.string(),
      state: v.picklist(['open', 'closed']),
      labels_url: v.string(),
      html_url: v.string(),
      created_at: v.string(),
      updated_at: v.string(),
      closed_at: v.nullable(v.string()),
      creator: v.nullable(publicUser),
      open_issues: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
      closed_issues: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
      due_on: v.nullable(v.string()),
    }),
  ),
  discussion: issue.entries.comments,
})
export const issueMutationOutput = v.union([
  v.object({ status: v.literal('ok'), ...issueResource.entries }),
  failure,
])
export const issueListOutput = v.union([v.array(issueResource), failure])
