import type { ProjectTask } from '../../../../domain/task/task.ts'

export interface ProjectTaskStore {
  /** Null blocks access to an ID from an earlier ownership generation. */
  read(): Promise<ProjectTask | undefined | null>
  save(task: ProjectTask): void
}
