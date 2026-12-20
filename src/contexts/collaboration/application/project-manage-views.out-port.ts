import type { ViewRevision } from '../domain/project-tracking-project-view.model.ts'

export type ViewAction = { projectId: string; viewId: string } & ViewRevision
export type ViewWriter = (command: ViewAction) => Promise<boolean>
