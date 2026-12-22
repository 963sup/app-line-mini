import type { BlockSource } from './repository-version-control-issue-source.service.ts'
import type { RepositoryItemLocation } from './repository-item-location.vo.ts'
import type { CommentRevision } from './repository-comment-history.entity.ts'
import type { CommentReaction } from './repository-comment-reactions.vo.ts'
import type {
  CloseReason,
  IssueContentRevision,
  IssueMetadata,
} from './repository-issue.aggregate.ts'

export type IssueEvidence = Readonly<{
  fileId: string
  revisionId: string
  version: number
  title: string
}>

export type IssueRelation = RepositoryItemLocation &
  Readonly<{
    kind: 'blocks' | 'sub-issue'
    incoming: boolean
    /** Absent on older projections. Only null establishes an open endpoint. */
    closeReason?: CloseReason | null
    title: string
  }>

/** 線性留言的來源讀取資料；不以目前 Issue 更新時間代替留言時間。 */
type IssueComment = Readonly<{
  id: string
  body: string
  authorId: string
  createdAt?: number
  version?: number
  updatedAt?: number
  deleted?: boolean
  reactions?: Array<CommentReaction>
  history?: Array<CommentRevision>
  moderated?: boolean
  deletedBy?: string
}>

/** Local history facts have no delivery consumers; each source command records its own transition. */
export type IssueLocalTimelineChange =
  | { type: 'issue.reopened' }
  | { type: 'issue.unassigned'; recipientId: string }
  | { type: 'issue.labeled' | 'issue.unlabeled'; labelId: string; labelName: string }
  | { type: 'issue.milestoned' | 'issue.demilestoned'; milestoneId: string; milestoneName?: string }

/** 詳情僅揭露當前來源庫已保存的事實，不從狀態推測歷史。 */
export type IssueTimelineEvent = Readonly<{
  id: string
  actorId?: string
  occurredAt: number
}> &
  (
    | { type: 'issue.assigned'; recipientId: string }
    | { type: 'issue.closed'; reason: CloseReason }
    | {
        type: 'issue.edited'
        contentRevision: number
        titleChanged: boolean
        bodyChanged: boolean
        metadataChanged?: boolean
      }
    | IssueLocalTimelineChange
  )

/** Authorized source projection. Omitted legacy fields do not imply empty history or current access. */
export type Issue = Readonly<
  IssueMetadata & {
    duplicateIssueId?: string | null
    closedAt?: number | null
    commentCount?: number
    repositoryArchived?: boolean
    classification?: {
      labels: Array<{ id: string; name: string; color: string; description: string }>
      milestone: {
        createdAt: number
        updatedAt: number
        closedAt: number | null
        createdBy: string
        openIssues: number
        closedIssues: number
        id: string
        number: number
        title: string
        state: 'open' | 'closed'
        description: string
        dueOn: string | null
      } | null
    }
    assigneeId: string | null
    id: string
    repositoryId: string
    number: number
    title: string
    participants?: Array<string>
    comments?: Array<IssueComment>
    timelineEvents?: Array<IssueTimelineEvent>
    body?: string
    contentRevision?: number
    collaborationRevision?: number
    contentHistory?: Array<IssueContentRevision>
    canEditContent?: boolean
    sourceBlock?: BlockSource
    sourceDiscussionId?: string
    createdBy?: string
    createdAt?: number
    updatedAt?: number
    mentionedUserIds?: Array<string>
    relations?: Array<IssueRelation>
    evidence?: Array<IssueEvidence>
    closeReason: CloseReason | null
    version: number
  }
>
