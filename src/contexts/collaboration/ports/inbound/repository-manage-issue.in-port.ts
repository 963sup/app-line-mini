import type { BlockSource } from '../../domain/repository-version-control-issue-source.service.ts'
import type {
  IssueChange,
  IssueCommentChange,
  IssueContentEdit,
} from '../../domain/repository-issue.aggregate.ts'
import type { CommentReactionChange } from '../../domain/repository-comment-reactions.vo.ts'

/** The Issue use case resolves a repository-local number to a stable ID before execution. Comment, content and work revisions are independent. */
export type ManageIssueCommand<TTarget = { id: string }> =
  | {
      action: 'create'
      requestId: string
      title: string
      body?: string
      sourceBlock?: BlockSource
      initialAssigneeId?: string
      workflowStatus?: 'Draft' | 'Backlog' | 'Todo' | 'In progress' | 'In review'
      initialLabels?: Array<string>
      initialMilestone?: number
      parentIssueId?: string
      issueType?: string
      issueFields?: Array<{ field_id: string; value: string | number }>
    }
  | (TTarget & { action: 'comment'; requestId: string; body: string })
  | (TTarget & IssueCommentChange)
  | (TTarget & CommentReactionChange)
  | (TTarget & IssueChange & { expectedVersion: number })
  | (TTarget & IssueContentEdit)
