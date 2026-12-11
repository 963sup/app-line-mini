/** A planning task in a User or Repository scope, carrying no Repository Issue state. */
export type ProjectTask = {
  id: string
  title: string
  dueOn?: string | null
  assigneeLabel?: string | null
  completedAt?: number
  deletedAt?: number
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
  if (current?.deletedAt !== undefined) return command.action === 'delete' ? current : undefined
  if (command.action === 'delete') return current && { ...current, deletedAt: command.now }
  if (command.action === 'reopen') {
    if (!current) return
    const { completedAt, ...open } = current
    return completedAt === undefined ? current : open
  }
  if (command.action === 'adopt') return current ?? command.task
  if (command.action === 'create') {
    if (!taskDateIsValid(command.task.dueOn ?? null)) return
    if (!current) return command.task
    if (current.title === command.task.title && current.dueOn === command.task.dueOn) return current
    return
  }
  if (command.action === 'edit' || command.action === 'set-due-date') {
    const task = current ?? (command.action === 'set-due-date' ? command.task : undefined)
    if (!task || task.completedAt !== undefined) return
    const title = command.action === 'edit' ? command.title : task.title
    const prior = task.dueOn ?? null
    if (prior === command.date && task.title === title) return task
    if (
      prior !== command.expectedDate ||
      (command.action === 'edit' && task.title !== command.expectedTitle) ||
      !taskDateIsValid(command.date)
    )
      return
    return { ...task, title, dueOn: command.date }
  }
  if (command.action !== 'complete') return
  const task = current ?? command.confirmed
  if (!task) return
  return task.completedAt === undefined ? { ...task, completedAt: command.now } : task
}

function taskDateIsValid(date: string | null) {
  if (date === null) return true
  const parsed = Date.parse(date)
  return (
    /^\d{4}-\d{2}-\d{2}$/u.test(date) &&
    Number.isFinite(parsed) &&
    new Date(parsed).toISOString().slice(0, 10) === date
  )
}
