import type { IssueChange } from '../../contracts/index.ts'
import type { Port } from '../ports/out/manage-issue.ts'

export type Command =
  | { action: 'create'; requestId: string; title: string }
  | (IssueChange & { id: string; expectedVersion: number })

export async function execute(
  command: Command,
  access: { canManage: boolean; canAssignTo: (id: string) => boolean | Promise<boolean> },
  store: Port,
) {
  if (command.action !== 'create' && !access.canManage) return { status: 'forbidden' }
  if (
    command.action === 'assign' &&
    command.assigneeId !== null &&
    !(await access.canAssignTo(command.assigneeId))
  )
    return { status: 'invalid' }
  const issue =
    command.action === 'create'
      ? await store.create(command.requestId, command.title)
      : await store.change(command.id, command.expectedVersion, command)
  return issue ? { status: 'ok', issue } : { status: 'conflict' }
}
