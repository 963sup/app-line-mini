import {
  canAdvanceVersion,
  isImmediateVersionSuccessor,
} from '../../../core/resource/resource-version.core.ts'
import {
  calendarDayTimestamp,
  isCalendarDay,
  utcDayKey,
  utcDayMs,
} from '../../../core/time/time-calendar-day.core.ts'

export type ProjectFieldKind = 'text' | 'number' | 'date' | 'single-select' | 'iteration'

function isStatusRole(role: unknown) {
  return role === 'status'
}

export interface ProjectFieldDraft {
  id: string
  name: string
  kind: ProjectFieldKind
  role?: 'status'
  /** Applied once, when a new Item is created or included. */
  defaultOptionId?: string | null
  options: Array<{ id: string; name: string; startOn?: string; endOn?: string }>
}

export type ProjectField = ProjectFieldDraft & Readonly<{ version: number }>
export interface ProjectFieldValue {
  fieldId: string
  value: string | number | null
  version: number
}

export function defaultStatusField(): ProjectField {
  return {
    id: 'status',
    name: 'Status',
    kind: 'single-select',
    role: 'status',
    options: [
      { id: 'todo', name: 'Todo' },
      { id: 'in-progress', name: 'In progress' },
      { id: 'done', name: 'Done' },
    ],
    version: 1,
  }
}

function sameFieldOption(
  a: ProjectField['options'][number],
  b: ProjectField['options'][number] | undefined,
) {
  return !!b && a.id === b.id && a.name === b.name && a.startOn === b.startOn && a.endOn === b.endOn
}

function hasValidOptionPeriods(field: ProjectFieldDraft) {
  if (field.kind !== 'iteration')
    return field.options.every(
      (option) => option.startOn === undefined && option.endOn === undefined,
    )
  const periods = [...field.options].sort((a, b) =>
    (a.startOn ?? '').localeCompare(b.startOn ?? ''),
  )
  return periods.every(
    (period, index) =>
      isCalendarDay(period.startOn) &&
      isCalendarDay(period.endOn) &&
      period.startOn <= period.endOn &&
      (index === 0 || periods[index - 1].endOn! < period.startOn),
  )
}

/** Validates a definition independently of its storage revision. Option identities are local. */
export function isValidProjectField(field: ProjectFieldDraft) {
  const names = field.options.map((option) => option.name.toLowerCase())
  return (
    (field.role === undefined || (field.kind === 'single-select' && isStatusRole(field.role))) &&
    /^[a-z0-9-]{1,128}$/i.test(field.id) &&
    field.name.trim() === field.name &&
    field.name.length > 0 &&
    field.name.length <= 128 &&
    (field.defaultOptionId == null ||
      (field.kind === 'single-select' &&
        field.options.some((option) => option.id === field.defaultOptionId))) &&
    hasValidOptionPeriods(field) &&
    (field.kind === 'single-select' || field.kind === 'iteration'
      ? field.options.length > 0 &&
        field.options.length <= 50 &&
        new Set(field.options.map((option) => option.id)).size === field.options.length &&
        new Set(names).size === names.length &&
        field.options.every(
          (option) =>
            /^[a-z0-9-]{1,128}$/i.test(option.id) &&
            option.name.trim() === option.name &&
            option.name.length > 0 &&
            option.name.length <= 128,
        )
      : ['text', 'number', 'date'].includes(field.kind) && field.options.length === 0)
  )
}

export function isValidProjectFieldValue(field: ProjectField, value: ProjectFieldValue['value']) {
  if (value === null) return true
  switch (field.kind) {
    case 'text':
      return typeof value === 'string' && value.length > 0 && value.length <= 512
    case 'number':
      return typeof value === 'number' && Number.isFinite(value)
    case 'date':
      return isCalendarDay(value)
    case 'iteration':
    case 'single-select':
      return field.options.some((option) => option.id === value)
  }
}

/** A retired field keeps its identity so delayed create/value commands cannot resurrect it. */
export type ProjectFieldDefinition = ProjectField &
  Readonly<{
    retired?: true
    retiredOptionIds?: Array<string>
  }>

export type FieldDefinitionChange =
  | {
      action: 'update'
      name: string
      options: ProjectField['options']
      expectedVersion: number
      defaultOptionId?: string | null
      removeOptionIds?: Array<string>
    }
  | { action: 'delete'; expectedVersion: number }

/** Checks immutable identity and stable option references, and recognizes exact immediate replays. */
export function changeFieldDefinition(
  current: ProjectFieldDefinition,
  command: FieldDefinitionChange,
): ProjectFieldDefinition | undefined {
  const version = current.version
  if (command.action === 'delete') {
    if (current.retired)
      return isImmediateVersionSuccessor(version, command.expectedVersion) ? current : undefined
    return version === command.expectedVersion && canAdvanceVersion(version)
      ? { ...current, version: version + 1, retired: true }
      : undefined
  }
  if (current.retired) return
  const retired = new Set(current.retiredOptionIds ?? [])
  const removed = current.options
    .filter((option) => !command.options.some(({ id }) => id === option.id))
    .map(({ id }) => id)
  const explicit = new Set(command.removeOptionIds ?? [])
  if (
    removed.some((id) => !explicit.has(id)) ||
    [...explicit].some((id) => !removed.includes(id) && !retired.has(id))
  )
    return
  if (command.options.some((option) => retired.has(option.id))) return
  const defaultOptionId =
    command.defaultOptionId !== undefined
      ? command.defaultOptionId
      : current.defaultOptionId && !removed.includes(current.defaultOptionId)
        ? current.defaultOptionId
        : null
  const next = {
    ...current,
    name: command.name,
    options: command.options,
    ...(current.defaultOptionId !== undefined || command.defaultOptionId !== undefined
      ? { defaultOptionId }
      : {}),
    ...(removed.length ? { retiredOptionIds: [...retired, ...removed] } : {}),
  }
  // Bound durable retired identities independently of the active option limit.
  if ((next.retiredOptionIds?.length ?? 0) > 1000 || !isValidProjectField(next)) return
  const unchanged =
    current.name === next.name &&
    (current.defaultOptionId ?? null) === (next.defaultOptionId ?? null) &&
    removed.length === 0 &&
    current.options.length === next.options.length &&
    current.options.every((option, index) => sameFieldOption(option, next.options[index]))
  if (isImmediateVersionSuccessor(version, command.expectedVersion) && unchanged) return current
  if (version !== command.expectedVersion) return
  if (unchanged) return current
  if (canAdvanceVersion(version)) return { ...next, version: version + 1 }
}

/** Default values are captured once; definition edits never backfill existing Items. */
export function initialFieldValues(
  fields: ReadonlyArray<ProjectFieldDefinition>,
): Array<ProjectFieldValue> {
  return fields.flatMap((field) =>
    !field.retired &&
    field.defaultOptionId &&
    isValidProjectFieldValue(field, field.defaultOptionId)
      ? [{ fieldId: field.id, value: field.defaultOptionId, version: 1 }]
      : [],
  )
}

/** Retired option references become unset without losing the item's version or reusing option IDs. */
export function projectFieldValues(
  fields: ReadonlyArray<ProjectField>,
  values: ReadonlyArray<ProjectFieldValue>,
): Array<ProjectFieldValue> {
  const definitions = new Map(fields.map((field) => [field.id, field]))
  return values.flatMap((value) => {
    const field = definitions.get(value.fieldId)
    return field
      ? [isValidProjectFieldValue(field, value.value) ? value : { ...value, value: null }]
      : []
  })
}

/** Generate explicit, contiguous inclusive date ranges with caller-provided stable identities. */
export function generateIterationOptions(
  startOn: string,
  durationDays: number,
  ids: ReadonlyArray<string>,
  firstNumber = 1,
): ProjectField['options'] {
  const start = calendarDayTimestamp(startOn)
  if (
    start === undefined ||
    !Number.isSafeInteger(durationDays) ||
    durationDays < 1 ||
    durationDays > 366 ||
    ids.length < 1 ||
    ids.length > 50
  )
    return []
  const result = ids.map((id, index) => ({
    id,
    name: 'Iteration ' + (firstNumber + index),
    startOn: utcDayKey(start + index * durationDays * utcDayMs),
    endOn: utcDayKey(start + ((index + 1) * durationDays - 1) * utcDayMs),
  }))
  return result.every((period) => isCalendarDay(period.startOn) && isCalendarDay(period.endOn))
    ? result
    : []
}

/** A retired field ID stays reserved even when its former name is reused. */
export function replaysFieldCreation(existing: ProjectFieldDefinition, field: ProjectFieldDraft) {
  return (
    existing.id === field.id &&
    !existing.retired &&
    existing.version === 1 &&
    existing.name === field.name &&
    existing.kind === field.kind &&
    existing.role === field.role &&
    (existing.defaultOptionId ?? null) === (field.defaultOptionId ?? null) &&
    existing.options.length === field.options.length &&
    existing.options.every((option, index) => sameFieldOption(option, field.options[index]))
  )
}

/** Only active names and the built-in status role are unique. Retired IDs still count toward capacity. */
export function mayDefineProjectField(
  fields: ReadonlyArray<Pick<ProjectFieldDefinition, 'id' | 'name' | 'role' | 'retired'>>,
  next: ProjectFieldDraft,
  updatingId?: string,
) {
  return (
    (updatingId !== undefined || fields.length < 50) &&
    !fields.some(
      (field) =>
        (updatingId === undefined || field.id !== updatingId) &&
        !field.retired &&
        (field.name.toLowerCase() === next.name.toLowerCase() ||
          (updatingId === undefined && next.role === 'status' && field.role === 'status')),
    )
  )
}

/** A versioned null prevents an older value from reappearing after a clear. */
export function replaceFieldValue(
  values: Array<ProjectFieldValue>,
  command: { fieldId: string; value: ProjectFieldValue['value']; expectedVersion: number },
) {
  const previous = values.find((entry) => entry.fieldId === command.fieldId)
  const version = previous?.version ?? 0
  if (
    isImmediateVersionSuccessor(version, command.expectedVersion) &&
    previous?.value === command.value
  )
    return values
  if (version !== command.expectedVersion || !canAdvanceVersion(version)) return
  return [
    ...values.filter((entry) => entry.fieldId !== command.fieldId),
    { fieldId: command.fieldId, value: command.value, version: version + 1 },
  ]
}
