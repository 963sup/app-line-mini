/** A repository-scoped planning task, carrying no Repository Issue state. */
export type ProjectTask = {
  id: string
  title: string
  dueOn?: string | null
  assigneeLabel?: string | null
  completedAt?: number
}

export type ProjectTaskCommand =
  | { action: 'read' }
  | { action: 'adopt'; task: ProjectTask }
  | { action: 'set-due-date'; task: ProjectTask; date: string | null; expectedDate: string | null }
  | { action: 'complete'; confirmed: ProjectTask; now: number }

export function changeProjectTask(
  current: ProjectTask | undefined,
  command: Exclude<ProjectTaskCommand, { action: 'read' }>,
) {
  if (command.action === 'adopt') return current ?? command.task
  if (command.action === 'set-due-date') {
    const task = current ?? command.task
    if (task.completedAt !== undefined) return
    const prior = task.dueOn ?? null
    if (prior === command.date) return task
    if (prior !== command.expectedDate) return
    if (command.date !== null) {
      const parsed = Date.parse(command.date)
      if (
        !/^\d{4}-\d{2}-\d{2}$/u.test(command.date) ||
        !Number.isFinite(parsed) ||
        new Date(parsed).toISOString().slice(0, 10) !== command.date
      )
        return
    }
    return { ...task, dueOn: command.date }
  }
  const task = current ?? command.confirmed
  return task.completedAt === undefined ? { ...task, completedAt: command.now } : task
}
