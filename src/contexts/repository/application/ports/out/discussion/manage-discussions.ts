import type { DiscussionCommand } from '../../../../domain/discussion/discussion.ts'

export type { DiscussionCommand }
export type SubmitDiscussion = (command: DiscussionCommand) => Promise<boolean>
