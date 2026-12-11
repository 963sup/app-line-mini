import type { IssueChange } from '../../../domain/issue/issue.ts'
import type { ManageIssue } from '../../ports/out/issue/manage-issue.ts'

export type ManageIssueCommand<Target = { id: string }> =
  | { action: 'create'; requestId: string; title: string; body?: string }
  | (Target & { action: 'comment'; requestId: string; body: string })
  | (Target & IssueChange & { expectedVersion: number })

export async function manageIssue(
  command: ManageIssueCommand,
  access: { canManage: boolean; canAssignTo: (id: string) => boolean | Promise<boolean> },
  store: ManageIssue,
) {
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
