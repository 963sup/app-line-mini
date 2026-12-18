import type { CommentRevision } from '../../../../domain/repository/comment-history.ts'
import type { CommentReaction } from '../../../../domain/repository/comment-reactions.ts'

export type DiscussionCategory = {
  id: string
  name: string
  format: 'open' | 'question' | 'announcement'
}
export type DiscussionSummary = {
  id: string
  number: number
  title: string
  categoryId: string
  closed: boolean
  version: number
  lastActivityAt?: number
}
/** 留言保留來源作者與時間；缺少歷史中繼資料時不推測。 */
type DiscussionComment = {
  id: string
  body: string
  parentId?: string
  authorId?: string
  createdAt?: number
  version?: number
  updatedAt?: number
  deleted?: boolean
  reactions?: Array<CommentReaction>
  history?: Array<CommentRevision>
  moderated?: boolean
  deletedBy?: string
  mentionedUserIds?: Array<string>
}

type DiscussionDetail = DiscussionSummary & {
  authorId?: string
  body: string
  /** Present only for a currently published announcement. */
  announcement?: { version: number; ownerGeneration: number }
  question: boolean
  answerId: string | null
  mentionedUserIds?: Array<string>
  issueNumbers: Array<number>
  comments: Array<DiscussionComment>
}
export type DiscussionReader = {
  categories: () => Promise<Array<DiscussionCategory>>
  list: () => Promise<Array<DiscussionSummary>>
  detail: (number: number) => Promise<DiscussionDetail | undefined>
}
