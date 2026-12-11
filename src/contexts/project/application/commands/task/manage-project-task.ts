import { changeProjectTask, type ProjectTaskCommand } from '../../../domain/task/task.ts'
import type { ProjectTaskStore } from '../../ports/out/task/task-store.ts'

type RepositoryAccess = { canManage: boolean; archived: boolean }

/** Read and write eligibility for repository-scoped tasks. */
export function projectTaskAccess({ canManage, archived }: RepositoryAccess) {
  return { canRead: canManage, canWrite: canManage && !archived }
}

/** A Project worklist adopts source facts after authorization, without choosing or changing a Project container. */
export async function manageProjectTask(
  command: ProjectTaskCommand,
  access: RepositoryAccess,
  store: ProjectTaskStore,
) {
  const { canRead, canWrite } = projectTaskAccess(access)
  if (command.action === 'read' ? !canRead : !canWrite) return { status: 'forbidden' } as const
  const current = await store.read()
  if (current === null) return { status: 'forbidden' } as const
  if (command.action === 'read')
    return current && current.deletedAt === undefined
      ? ({ status: 'ok', record: current } as const)
      : ({ status: 'not-found' } as const)
  if (
    !current &&
    (command.action === 'edit' ||
      command.action === 'reopen' ||
      command.action === 'delete' ||
      (command.action === 'complete' && !command.confirmed))
  )
    return { status: 'not-found' } as const
  const record = changeProjectTask(current, command)
  if (!record?.title.trim()) return { status: 'invalid' } as const
  if (record !== current) store.save(record)
  return { status: 'ok', record } as const
}
