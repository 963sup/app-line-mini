import { changeProjectTask, type ProjectTaskCommand } from '../../../domain/task/task.ts'
import type { ProjectTaskStore } from '../../ports/out/task/task-store.ts'

/** A Project worklist adopts source facts after authorization, without choosing or changing a Project container. */
export async function manageProjectTask(
  command: ProjectTaskCommand,
  access: { canManage: boolean; archived: boolean },
  store: ProjectTaskStore,
) {
  if (!access.canManage || (command.action !== 'read' && access.archived))
    return { status: 'forbidden' } as const
  const current = await store.read()
  if (current === null) return { status: 'forbidden' } as const
  if (command.action === 'read')
    return current
      ? ({ status: 'ok', record: current } as const)
      : ({ status: 'not-found' } as const)
  if (
    !current &&
    (command.action === 'edit' || (command.action === 'complete' && !command.confirmed))
  )
    return { status: 'not-found' } as const
  const record = changeProjectTask(current, command)
  if (!record?.title.trim()) return { status: 'invalid' } as const
  if (record !== current) store.save(record)
  return { status: 'ok', record } as const
}
