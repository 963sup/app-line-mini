import {
  canAdvanceVersion,
  isImmediateVersionSuccessor,
} from '../../../core/resource/resource-version.core.ts'
import {
  initialFieldValues,
  isValidProjectFieldValue,
  replaceFieldValue,
} from './project-tracking-project-field.entity.ts'
import type {
  ProjectFieldDefinition,
  ProjectFieldValue,
} from './project-tracking-project-field.entity.ts'
import type { TaskMoveIntent } from './project-planning-task.aggregate.ts'

/** Normalizes a title before the draft is written under the project. */
export function draftTitle(input: string) {
  const title = input.trim()
  return title && title.length <= 512 ? title : undefined
}

/** Normalize edits before dispatch. The transaction accepts only the canonical content. */
export function draftContent(input: { title: string; body: string }) {
  const title = draftTitle(input.title)
  if (title && input.body.length <= 8192) return { title, body: input.body }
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
      isValidProjectFieldValue(field, 'todo'),
  )
  if (!status) return
  const values = new Map(initialFieldValues(fields).map((value) => [value.fieldId, value]))
  values.set(status.id, { fieldId: status.id, value: 'todo', version: 1 })
  if (intent.expectedDate !== null) {
    const date = fields.find(
      (field) => field.id === intent.dateFieldId && !field.retired && field.kind === 'date',
    )
    if (!date || !isValidProjectFieldValue(date, intent.expectedDate)) return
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
) &
  Readonly<{ fieldValues?: Array<ProjectFieldValue> }>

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

export type DraftRevision = Readonly<{ expectedVersion: number }> &
  ({ action: 'edit'; title: string; body: string } | { action: 'delete' })

/** A deleted draft cannot be recreated, converted or edited. Its last deletion may be retried. */
export function reviseDraft(item: StoredProjectItem | undefined, command: DraftRevision) {
  if (item?.kind !== 'draft') return
  const version = item.contentVersion ?? 0
  if (item.deleted)
    return command.action === 'delete' &&
      isImmediateVersionSuccessor(version, command.expectedVersion)
      ? item
      : undefined
  if (command.action === 'edit') {
    if (draftContent(command)?.title !== command.title) return
    const same = item.title === command.title && (item.body ?? '') === command.body
    if (isImmediateVersionSuccessor(version, command.expectedVersion) && same) return item
    if (version !== command.expectedVersion || !canAdvanceVersion(version)) return
    if (same) return item
    return { ...item, title: command.title, body: command.body, contentVersion: version + 1 }
  }
  if (version !== command.expectedVersion || !canAdvanceVersion(version)) return
  return { kind: 'draft', title: '', deleted: true, contentVersion: version + 1 } as const
}

/** Only the initial built-in Done identity completes a planning item. */
export function itemDone(status: ProjectFieldDefinition | undefined, item: StoredProjectItem) {
  return (
    status?.role === 'status' &&
    !status.retired &&
    status.options.some((option) => option.id === 'done') &&
    item.fieldValues?.some((value) => value.fieldId === 'status' && value.value === 'done')
  )
}

/** Deleted drafts lose their identity for membership operations but retain a durable tombstone. */
export function isRetainedProjectItem(
  item: StoredProjectItem | undefined,
): item is StoredProjectItem & { deleted?: never } {
  switch (item?.kind) {
    case 'draft':
      return !item.deleted
    case 'issue':
      return !!item.issueId
    default:
      return false
  }
}

/** A creation receipt remains bound to the original title after editing or promotion.
 * Removing the item or deleting the draft permanently prevents replay.
 */
export function replaysDraftCreation(
  recordedTitle: unknown,
  title: string,
  item: StoredProjectItem | undefined,
) {
  return recordedTitle === title && isRetainedProjectItem(item)
}

/** An Issue-backed Item requires current source access even when the field write is a replay. */
export function planItemEdit(
  item: StoredProjectItem | undefined,
  edit:
    | { archived: boolean }
    | {
        field: ProjectFieldDefinition | undefined
        fieldId: string
        value: ProjectFieldValue['value']
        expectedVersion: number
      },
) {
  if (!isRetainedProjectItem(item)) return
  const issueId = item.kind === 'draft' ? undefined : item.issueId
  if ('archived' in edit) return { issueId, patch: { archived: edit.archived } }
  const { field } = edit
  if (
    !field ||
    field.id !== edit.fieldId ||
    field.retired ||
    !isValidProjectFieldValue(field, edit.value)
  )
    return
  const previous = item.fieldValues ?? []
  const fieldValues = replaceFieldValue(previous, edit)
  if (fieldValues) return { issueId, patch: fieldValues === previous ? undefined : { fieldValues } }
}

type FieldEdit = Exclude<Parameters<typeof planItemEdit>[1], { archived: boolean }>
export function planFieldBatch(
  item: StoredProjectItem | undefined,
  edits: ReadonlyArray<FieldEdit>,
) {
  if (!item || !edits.length || new Set(edits.map((e) => e.fieldId)).size !== edits.length) return
  let current = item
  for (const edit of edits) {
    const plan = planItemEdit(current, edit)
    if (!plan) return
    if (plan.patch && 'fieldValues' in plan.patch)
      current = { ...current, fieldValues: plan.patch.fieldValues }
  }
  return current
}
