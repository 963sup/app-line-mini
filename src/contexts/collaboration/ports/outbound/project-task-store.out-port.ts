import type { ProjectTask, TaskMoveIntent } from '../../domain/project-planning-task.aggregate.ts'

export interface ProjectTaskStore {
  /** Null means the stored identity, ownership generation or source does not match. Only undefined is absent. */
  read: () => Promise<ProjectTask | undefined | null>
  save: (task: ProjectTask) => void
}

/** All destination reads happen before the returned write; replay may return a current Item without a write. */
export type PreparePersonalTaskDraft = (
  task: ProjectTask,
  intent: TaskMoveIntent,
) => Promise<{ itemId: string; commit?: () => void } | undefined>
