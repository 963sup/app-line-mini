import { initialFieldValues, validFieldValue } from '../project-field/project-field.ts'
import type { ProjectFieldDefinition, ProjectFieldValue } from '../project-field/project-field.ts'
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

/** Authoritative item fields before any viewer-specific projection. */
export type StoredProjectItem = (
  | {
      kind: 'draft'
      title: string
      body?: string
      contentVersion?: number
      deleted?: true
      archived?: boolean
    }
  | { kind: 'issue'; issueId: string; archived?: boolean }
) & { fieldValues?: Array<ProjectFieldValue> }

/** Decide from the current item and deterministic Issue identity inside the transaction.
 * Replay still requires the destination to confirm the actual Issue and repository.
 */
export function planDraftConversion(item: StoredProjectItem | undefined, issueId: string) {
  if (!item) return { kind: 'reject' } as const
  if (item.kind === 'issue')
    return item.issueId === issueId ? ({ kind: 'replay' } as const) : ({ kind: 'reject' } as const)
  if (item.deleted) return { kind: 'reject' } as const
  const next: StoredProjectItem = {
    kind: 'issue',
    issueId,
    ...(item.archived && { archived: true }),
    ...(item.fieldValues && { fieldValues: item.fieldValues }),
  }
  return { kind: 'convert', title: item.title, body: item.body, next } as const
}
