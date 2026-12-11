import type {
  SubmitDiscussion,
  DiscussionCommand,
} from '../../ports/out/discussion/manage-discussions.ts'
/** 管理意圖保留既有權限；留言作者資格在來源交易判斷。 */
export async function manageDiscussions(
  canManage: boolean,
  intent: DiscussionCommand,
  submit: SubmitDiscussion,
) {
  if (
    !canManage &&
    intent.action !== 'start' &&
    intent.action !== 'comment' &&
    intent.action !== 'edit-comment' &&
    intent.action !== 'delete-comment' &&
    intent.action !== 'add-reaction' &&
    intent.action !== 'remove-reaction'
  )
    return { status: 'forbidden' } as const
  return (await submit(intent)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
