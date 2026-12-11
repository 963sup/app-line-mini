import type { DiscussionChange } from '../../../../domain/discussion/discussion.ts'

export type DiscussionCommand =
  | { action: 'create-category'; id: string; name: string; format: 'open' | 'question' }
  | { action: 'start'; id: string; categoryId: string; title: string; body: string }
  | { action: 'create-issue'; discussionId: string; id: string }
  | { action: 'comment'; id: string; discussionId: string; body: string; parentId?: string }
  | (DiscussionChange & { discussionId: string })
export type SubmitDiscussion = (command: DiscussionCommand) => Promise<boolean>
