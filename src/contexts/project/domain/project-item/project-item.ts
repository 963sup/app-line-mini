import { initialFieldValues, validFieldValue } from '../project-field/project-field.ts'
import type { ProjectFieldDefinition } from '../project-field/project-field.ts'
import type { TaskMoveIntent } from '../task/task.ts'

/** Normalizes a title before the draft is written under the project. */
export function draftTitle(input: string) {
  const title = input.trim()
  return title && title.length <= 512 ? title : undefined
}

/** Transfer into the existing planning fields. An open task must not inherit a completed default. */
export function taskDraftFields(
  fields: ReadonlyArray<ProjectFieldDefinition>,
  intent: TaskMoveIntent,
) {
  const status = fields.find(
    (field) =>
      !field.retired &&
      field.id === 'status' &&
      field.role === 'status' &&
      field.kind === 'single-select' &&
      validFieldValue(field, 'todo'),
  )
  if (!status) return
  const values = new Map(initialFieldValues(fields).map((value) => [value.fieldId, value]))
  values.set(status.id, { fieldId: status.id, value: 'todo', version: 1 })
  if (intent.expectedDate !== null) {
    const date = fields.find(
      (field) => field.id === intent.dateFieldId && !field.retired && field.kind === 'date',
    )
    if (!date || !validFieldValue(date, intent.expectedDate)) return
    values.set(date.id, { fieldId: date.id, value: intent.expectedDate, version: 1 })
  }
  return [...values.values()]
}
