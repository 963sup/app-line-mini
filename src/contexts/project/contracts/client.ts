export { parseResourceNumber } from '../../../core/resource/location.ts'
export type { ViewAction } from '../application/ports/out/project-view/manage-views.ts'
export type {
  DraftProjectItem,
  IssueProjectItem,
  ProjectItem,
  ProjectListEntry,
  ProjectListSelection,
} from '../application/ports/out/project/list-my-projects.ts'
export type { ProjectViewSummary } from '../domain/project-view/project-view.ts'
export type { FieldAction } from '../application/ports/out/project-field/manage-fields.ts'
export type {
  ProjectField,
  ProjectFieldKind,
  ProjectFieldValue,
} from '../domain/project-field/project-field.ts'
export type { DraftChange } from '../application/ports/out/project-item/manage-draft.ts'

export { generateIterationOptions } from '../domain/project-field/project-field.ts'

/** Project date and iteration fields share the source's canonical calendar-day parser. */
export { calendarDayTimestamp as projectDateTimestamp } from '../../../core/time/calendar-day.ts'
