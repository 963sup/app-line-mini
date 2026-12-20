export { parseResourceNumber } from '../../../core/resource/resource-location.core.ts'
export type { ViewAction } from '../application/project-tracking.out-port.ts'
export type {
  DraftProjectItem,
  IssueProjectItem,
  ProjectItem,
  ProjectListEntry,
  ProjectListSelection,
} from '../application/project-list-my-projects.out-port.ts'
export type { ProjectViewSummary } from '../domain/project-tracking-project-view.entity.ts'
export type { FieldAction } from '../application/project-tracking.out-port.ts'
export type {
  ProjectField,
  ProjectFieldKind,
  ProjectFieldValue,
} from '../domain/project-tracking-project-field.entity.ts'
export type { DraftChange } from '../application/project-manage-draft.out-port.ts'

export { generateIterationOptions } from '../domain/project-tracking-project-field.entity.ts'

/** Project date and iteration fields share the source's canonical calendar-day parser. */
export { calendarDayTimestamp as projectDateTimestamp } from '../../../core/time/time-calendar-day.core.ts'
