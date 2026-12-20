import { issueCloseReasons } from '../domain/repository-issue.aggregate.ts'
import type { Issue } from '../domain/repository-issue-detail.entity.ts'
import * as v from 'valibot'
import { commentHistory } from './repository-comment-history.schema.ts'
import { commentReactions } from './repository-comment-reaction.schema.ts'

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
  id: v.string(),
  repositoryId: v.string(),
  number: v.number(),
  title: v.string(),
  participants: v.optional(v.array(v.string())),
  comments: v.optional(
    v.array(
      v.object({
        id: v.string(),
        body: v.string(),
        authorId: v.string(),
        createdAt: v.optional(v.number()),
        version: v.optional(v.number()),
        updatedAt: v.optional(v.number()),
        deleted: v.optional(v.boolean()),
        reactions: v.optional(commentReactions),
        history: v.optional(commentHistory),
        moderated: v.optional(v.boolean()),
        deletedBy: v.optional(v.string()),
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
  closeReason: v.nullable(closeReason),
  version: v.number(),
}) satisfies v.GenericSchema<unknown, Omit<Issue, 'collaborationRevision'>>
const failure = v.object({
  status: v.picklist(['forbidden', 'unauthenticated', 'not-found', 'invalid', 'conflict']),
})
export const issueMutationOutput = v.union([v.object({ status: v.literal('ok'), issue }), failure])
export const issueListOutput = v.union([
  v.object({ status: v.literal('ok'), canManage: v.boolean(), issues: v.array(issue) }),
  failure,
])
