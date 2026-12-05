export type DiscussionCommand =
  | { action: 'create-category'; id: string; name: string; format: 'open' | 'question' }
  | { action: 'start'; id: string; categoryId: string; title: string; body: string }
  | { action: 'comment'; id: string; discussionId: string; body: string }
  | { action: 'close' | 'reopen'; discussionId: string; version: number }
  | { action: 'answer'; discussionId: string; version: number; commentId: string }
  | { action: 'clear-answer'; discussionId: string; version: number }
export type SubmitDiscussion = (command: DiscussionCommand) => Promise<boolean>
