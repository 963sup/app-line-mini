import type {
  IssueChange,
  IssueCommentChange,
  IssueContentEdit,
} from '../../../domain/issue/issue.ts'
import type { CommentReactionChange } from '../../../contracts/index.ts'
import type { ManageIssue } from '../../ports/out/issue/manage-issue.ts'

export type ManageIssueCommand<TTarget = { id: string }> =
  | { action: 'create'; requestId: string; title: string; body?: string }
  | (TTarget & { action: 'comment'; requestId: string; body: string })
  | (TTarget & IssueCommentChange)
  | (TTarget & CommentReactionChange)
  | (TTarget & IssueChange & { expectedVersion: number })
  | (TTarget & IssueContentEdit)

/** 來源工作與留言各自採用其版本及授權；作者資格由留言交易查核。 */
export async function manageIssue(
  command: Exclude<ManageIssueCommand, { action: 'edit' }>,
  access: {
    canManage: boolean
    canModerate: boolean
    canAssignTo: (id: string) => boolean | Promise<boolean>
  },
  store: ManageIssue,
) {
  if (command.action === 'add-reaction' || command.action === 'remove-reaction') {
    const issue = await store.reactToComment(command.id, command)
    return issue ? ({ status: 'ok', issue } as const) : ({ status: 'conflict' } as const)
  }
  if (command.action === 'moderate-comment' && !access.canModerate)
    return { status: 'forbidden' } as const
  if (
    command.action === 'edit-comment' ||
    command.action === 'delete-comment' ||
    command.action === 'moderate-comment'
  ) {
    const issue = await store.reviseComment(command.id, command)
    return issue ? ({ status: 'ok', issue } as const) : ({ status: 'conflict' } as const)
  }
  if (command.action !== 'create' && command.action !== 'comment' && !access.canManage)
    return { status: 'forbidden' } as const
  if (
    command.action === 'assign' &&
    command.assigneeId !== null &&
    !(await access.canAssignTo(command.assigneeId))
  )
    return { status: 'invalid' } as const
  const issue =
    command.action === 'create'
      ? await store.create(command.requestId, command.title, command.body)
      : command.action === 'comment'
        ? await store.comment(command.id, command.requestId, command.body)
        : await store.change(command.id, command.expectedVersion, command)
  return issue ? ({ status: 'ok', issue } as const) : ({ status: 'conflict' } as const)
}

/**
 * A committed close may trigger a best-effort delivery drain; the durable source event
 * remains authoritative even when that independent drain fails.
 */
export async function manageIssueAndNotify(
  command: Exclude<ManageIssueCommand, { action: 'edit' }>,
  access: Parameters<typeof manageIssue>[1],
  store: ManageIssue,
  organizationOwned: boolean,
  notify: () => Promise<unknown>,
  report: (error: unknown) => void,
) {
  const result = await manageIssue(command, access, store)
  if (command.action === 'close' && result.status === 'ok' && organizationOwned) {
    try {
      await notify()
    } catch (error) {
      report(error)
    }
  }
  return result
}
