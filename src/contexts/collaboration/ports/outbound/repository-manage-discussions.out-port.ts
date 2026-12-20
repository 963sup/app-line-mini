import type { DiscussionCommand } from '../../domain/repository-discussion.aggregate.ts'

export type SubmitDiscussion = (command: DiscussionCommand) => Promise<boolean>
