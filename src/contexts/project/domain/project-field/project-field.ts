export type ProjectFieldKind = 'text' | 'number' | 'date' | 'single-select' | 'iteration'

export interface ProjectField {
  id: string
  name: string
  kind: ProjectFieldKind
  role?: 'status'
  options: { id: string; name: string; startOn?: string; endOn?: string }[]
  /** Absent on legacy definitions, whose initial revision is zero. */
  version?: number
}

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

function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value
}

export function sameFieldOption(
  a: ProjectField['options'][number],
  b: ProjectField['options'][number] | undefined,
) {
  return !!b && a.id === b.id && a.name === b.name && a.startOn === b.startOn && a.endOn === b.endOn
}

function validPeriods(field: ProjectField) {
  if (field.kind !== 'iteration')
    return field.options.every(
      (option) => option.startOn === undefined && option.endOn === undefined,
    )
  const periods = [...field.options].sort((a, b) =>
    (a.startOn ?? '').localeCompare(b.startOn ?? ''),
  )
  return periods.every(
    (period, index) =>
      validDate(period.startOn) &&
      validDate(period.endOn) &&
      period.startOn <= period.endOn &&
      (index === 0 || periods[index - 1]!.endOn! < period.startOn),
  )
}

/** Validates a definition independently of its storage revision. Option identities are local. */
export function validProjectField(field: ProjectField) {
  const names = field.options.map((option) => option.name.toLowerCase())
  return (
    (field.role === undefined || (field.role === 'status' && field.kind === 'single-select')) &&
    /^[a-z0-9-]{1,128}$/i.test(field.id) &&
    field.name.trim() === field.name &&
    field.name.length > 0 &&
    field.name.length <= 128 &&
    validPeriods(field) &&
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

export function validFieldValue(field: ProjectField, value: ProjectFieldValue['value']) {
  if (value === null) return true
  switch (field.kind) {
    case 'text':
      return typeof value === 'string' && value.length > 0 && value.length <= 512
    case 'number':
      return typeof value === 'number' && Number.isFinite(value)
    case 'date':
      return validDate(value)
    case 'iteration':
    case 'single-select':
      return field.options.some((option) => option.id === value)
  }
}

/** A retired field keeps its identity so delayed create/value commands cannot resurrect it. */
export type ProjectFieldDefinition = ProjectField & { retired?: true }

export type FieldDefinitionChange =
  | { action: 'update'; name: string; options: ProjectField['options']; expectedVersion: number }
  | { action: 'delete'; expectedVersion: number }

/** Checks immutable identity and stable option references, and recognizes exact immediate replays. */
export function changeFieldDefinition(
  current: ProjectFieldDefinition,
  command: FieldDefinitionChange,
): ProjectFieldDefinition | undefined {
  const version = current.version ?? 0
  if (command.action === 'delete') {
    if (current.retired) return version === command.expectedVersion + 1 ? current : undefined
    return version === command.expectedVersion
      ? { ...current, version: version + 1, retired: true }
      : undefined
  }
  if (current.retired) return
  const next = { ...current, name: command.name, options: command.options }
  if (!validProjectField(next)) return
  // Removing an option requires a separate reference-retirement policy; never rebind an ID.
  if (current.options.some((option) => !next.options.some(({ id }) => id === option.id))) return
  const unchanged =
    current.name === next.name &&
    current.options.length === next.options.length &&
    current.options.every((option, index) => sameFieldOption(option, next.options[index]))
  if (version === command.expectedVersion + 1 && unchanged) return current
  if (version !== command.expectedVersion) return
  return unchanged ? current : { ...next, version: version + 1 }
}
