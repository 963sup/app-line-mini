import type { DiscussionCommand } from '../domain/repository-discussion.model.ts'

export type SubmitDiscussion = (command: DiscussionCommand) => Promise<boolean>
