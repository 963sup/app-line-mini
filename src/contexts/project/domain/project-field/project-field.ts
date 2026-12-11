export type ProjectFieldKind = 'text' | 'number' | 'date' | 'single-select'

export interface ProjectField {
  id: string
  name: string
  kind: ProjectFieldKind
  options: { id: string; name: string }[]
}

export interface ProjectFieldValue {
  fieldId: string
  value: string | number | null
  version: number
}

/** Definitions are immutable in this slice. Option identities are local to their field. */
export function validProjectField(field: ProjectField) {
  const names = field.options.map((option) => option.name.toLowerCase())
  return (
    /^[a-z0-9-]{1,128}$/i.test(field.id) &&
    field.name.trim() === field.name &&
    field.name.length > 0 &&
    field.name.length <= 128 &&
    (field.kind === 'single-select'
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
    case 'date': {
      if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
      const parsed = new Date(value + 'T00:00:00Z')
      return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value
    }
    case 'single-select':
      return field.options.some((option) => option.id === value)
  }
}
