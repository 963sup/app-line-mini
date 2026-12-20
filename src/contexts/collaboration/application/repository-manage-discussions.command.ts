import { discussionAccess } from '../domain/repository-discussion.aggregate.ts'
import type { DiscussionCommand } from '../domain/repository-discussion.aggregate.ts'
import type { SubmitDiscussion } from '../ports/outbound/repository-manage-discussions.out-port.ts'
/** 管理意圖保留既有權限；留言作者資格在來源交易判斷。 */
export async function manageDiscussions(
  canManage: boolean,
  intent: DiscussionCommand,
  submit: SubmitDiscussion,
) {
  if (!canManage && discussionAccess(intent.action) !== 'read')
    return { status: 'forbidden' } as const
  return (await submit(intent)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
