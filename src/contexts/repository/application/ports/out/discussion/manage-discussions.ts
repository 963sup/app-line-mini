import type {
  DiscussionAnnouncementChange,
  DiscussionChange,
  DiscussionCommentChange,
} from '../../../../domain/discussion/discussion.ts'

import type { CommentReactionChange } from '../../../../domain/repository/comment-reactions.ts'

/** 同一討論的具名操作，留言版本不等於討論版本。 */
export type DiscussionCommand =
  | {
      action: 'create-category'
      id: string
      name: string
      format: 'open' | 'question' | 'announcement'
    }
  | { action: 'start'; id: string; categoryId: string; title: string; body: string }
  | { action: 'create-issue'; discussionId: string; id: string }
  | { action: 'comment'; id: string; discussionId: string; body: string; parentId?: string }
  | (DiscussionCommentChange & { discussionId: string })
  | (CommentReactionChange & { discussionId: string })
  | (DiscussionChange & { discussionId: string })
  | (DiscussionAnnouncementChange & { discussionId: string })
export type SubmitDiscussion = (command: DiscussionCommand) => Promise<boolean>
