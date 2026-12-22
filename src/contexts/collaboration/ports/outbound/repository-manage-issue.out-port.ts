import type { CommentReactionChange } from '../../domain/repository-comment-reactions.vo.ts'
import type { Issue } from '../../domain/repository-issue-detail.entity.ts'
import type { IssueChange, IssueCommentChange } from '../../domain/repository-issue.aggregate.ts'

/** 工作來源的寫入 Port；留言修訂由同一來源交易保護。 */
export type ManageIssue = {
  reactToComment: (id: string, command: CommentReactionChange) => Promise<Issue | undefined>
  reviseComment: (id: string, command: IssueCommentChange) => Promise<Issue | undefined>
  comment: (id: string, requestId: string, body: string) => Promise<Issue | undefined>
  create: (
    requestId: string,
    title: string,
    body?: string,
    sourceBlock?: Issue['sourceBlock'],
    metadata?: Pick<Issue, 'issueFields' | 'issueType' | 'workflowStatus'> & {
      initialAssigneeId?: string
      initialLabels?: Array<string>
      initialMilestone?: number
      parentIssueId?: string
    },
  ) => Promise<Issue | undefined>
  change: (id: string, version: number, change: IssueChange) => Promise<Issue | undefined>
}
