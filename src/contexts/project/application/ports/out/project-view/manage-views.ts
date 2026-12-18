import type { ViewRevision } from '../../../../domain/project-view/project-view.ts'

export type ViewAction = { projectId: string; viewId: string } & ViewRevision
export type ViewWriter = (command: ViewAction) => Promise<boolean>
