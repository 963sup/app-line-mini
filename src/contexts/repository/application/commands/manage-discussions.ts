import type { SubmitDiscussion, DiscussionCommand } from '../ports/out/manage-discussions.ts'
export async function execute(
  canManage: boolean,
  intent: DiscussionCommand,
  submit: SubmitDiscussion,
) {
  if (!canManage && intent.action !== 'start' && intent.action !== 'comment')
    return { status: 'forbidden' } as const
  return (await submit(intent)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
