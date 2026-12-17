import type { ProjectViewSummary } from '../../../../domain/project-view/project-view.ts'

type ViewFields = Pick<ProjectViewSummary, 'name' | 'filter' | 'sort'> &
  Partial<Pick<ProjectViewSummary, 'layout' | 'groupFieldId' | 'roadmap'>>
type Target = { projectId: string; viewId: string }
export type ViewAction = Target &
  (
    | ({ action: 'create' } & ViewFields)
    | ({ action: 'update'; version: number } & ViewFields)
    | { action: 'delete'; version: number }
  )
export type ViewWriter = (command: ViewAction) => Promise<boolean>
