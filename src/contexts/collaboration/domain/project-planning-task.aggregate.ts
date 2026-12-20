import { isCalendarDay } from '../../../core/time/time-calendar-day.core.ts'

/** A planning task in a User or Repository scope, carrying no Repository Issue state. */
export type ProjectTask = Readonly<{
  id: string
  title: string
  dueOn?: string | null
  assigneeLabel?: string | null
  completedAt?: number
  deletedAt?: number
  /** Terminal handover receipt; this source no longer accepts task commands. */
  movedTo?: TaskMoveTarget & { itemId: string }
}>

type TaskMoveTarget = { projectId: string; dateFieldId: string | null }
export type TaskMoveIntent = TaskMoveTarget & { expectedTitle: string; expectedDate: string | null }

/** Only the current, unassigned and uncompleted personal task can be handed over without losing facts. */
export function matchesTaskMove(task: ProjectTask, intent: TaskMoveIntent) {
  return (
    task.deletedAt === undefined &&
    task.completedAt === undefined &&
    task.assigneeLabel == null &&
    task.title.trim() === task.title &&
    task.title.length > 0 &&
    task.title.length <= 512 &&
    task.title === intent.expectedTitle &&
    (task.dueOn ?? null) === intent.expectedDate &&
    (intent.expectedDate === null
      ? intent.dateFieldId === null
      : intent.dateFieldId !== null && isCalendarDay(intent.expectedDate)) &&
    (!task.movedTo ||
      (task.movedTo.projectId === intent.projectId &&
        task.movedTo.dateFieldId === intent.dateFieldId))
  )
}

export type ProjectTaskCommand =
  | { action: 'read' }
  | { action: 'adopt' | 'create'; task: ProjectTask }
  | {
      action: 'edit'
      title: string
      date: string | null
      expectedTitle: string
      expectedDate: string | null
    }
  | { action: 'set-due-date'; task: ProjectTask; date: string | null; expectedDate: string | null }
  | { action: 'complete'; confirmed?: ProjectTask; now: number }
  | { action: 'reopen' }
  | { action: 'delete'; now: number }

export function changeProjectTask(
  current: ProjectTask | undefined,
  command: Exclude<ProjectTaskCommand, { action: 'read' }>,
): ProjectTask | undefined {
  if (current?.movedTo) return
  if (current?.deletedAt !== undefined) return command.action === 'delete' ? current : undefined
  if (command.action === 'delete') return current && { ...current, deletedAt: command.now }
  if (command.action === 'reopen') {
    if (!current) return
    const { completedAt, ...open } = current
    return completedAt === undefined ? current : open
  }
  if (command.action === 'adopt') return current ?? command.task
  if (command.action === 'create') {
    if (command.task.dueOn != null && !isCalendarDay(command.task.dueOn)) return
    if (!current) return command.task
    if (current.title === command.task.title && current.dueOn === command.task.dueOn) return current
    return
  }
  switch (command.action) {
    case 'edit':
    case 'set-due-date': {
      const task = current ?? (command.action === 'set-due-date' ? command.task : undefined)
      if (!task || task.completedAt !== undefined) return
      const title = command.action === 'edit' ? command.title : task.title
      const prior = task.dueOn ?? null
      if (prior === command.date && task.title === title) return task
      if (
        prior !== command.expectedDate ||
        (command.action === 'edit' && task.title !== command.expectedTitle) ||
        (command.date !== null && !isCalendarDay(command.date))
      )
        return
      return { ...task, title, dueOn: command.date }
    }
    case 'complete': {
      const task = current ?? command.confirmed
      if (!task) return
      return task.completedAt === undefined ? { ...task, completedAt: command.now } : task
    }
  }
}

/** Completed tasks remain listed. Deleted or transferred tasks are terminal receipts. */
export function isRetainedTask(task: ProjectTask) {
  return task.deletedAt === undefined && !task.movedTo
}
