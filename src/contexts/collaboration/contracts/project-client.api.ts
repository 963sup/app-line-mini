export { parseResourceNumber } from '../../../core/resource/resource-location.core.ts'
export type { ViewAction } from '../application/project-manage-views.out-port.ts'
export type {
  DraftProjectItem,
  IssueProjectItem,
  ProjectItem,
  ProjectListEntry,
  ProjectListSelection,
} from '../application/project-list-my-projects.out-port.ts'
export type { ProjectViewSummary } from '../domain/project-tracking-project-view.model.ts'
export type { FieldAction } from '../application/project-manage-fields.out-port.ts'
export type {
  ProjectField,
  ProjectFieldKind,
  ProjectFieldValue,
} from '../domain/project-tracking-project-field.model.ts'
export type { DraftChange } from '../application/project-manage-draft.out-port.ts'

export { generateIterationOptions } from '../domain/project-tracking-project-field.model.ts'

/** Project date and iteration fields share the source's canonical calendar-day parser. */
export { calendarDayTimestamp as projectDateTimestamp } from '../../../core/time/time-calendar-day.core.ts'
