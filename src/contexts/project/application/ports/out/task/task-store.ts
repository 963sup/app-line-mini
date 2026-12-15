import type { ProjectTask, TaskMoveIntent } from '../../../../domain/task/task.ts'

export interface ProjectTaskStore {
  /** Null blocks access to an ID from an earlier ownership generation. */
  read: () => Promise<ProjectTask | undefined | null>
  save: (task: ProjectTask) => void
}

/** All destination reads happen before the returned write; replay may return a current Item without a write. */
export type PreparePersonalTaskDraft = (
  task: ProjectTask,
  intent: TaskMoveIntent,
) => Promise<{ itemId: string; commit?: () => void } | undefined>
