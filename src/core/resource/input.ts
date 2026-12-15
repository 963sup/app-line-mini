import * as v from 'valibot'

export function publicSearch(input: unknown, keys: readonly string[]): Record<string, string> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('無效的查詢參數')
  const fields: Record<string, string> = {}
  for (const key of keys) {
    if (!Object.hasOwn(input, key)) continue
    const value: unknown = Reflect.get(input, key)
    // Router parses JSON primitives in search strings. HTTP GET delivers strings.
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
      fields[key] = String(value)
  }
  return fields
}

export function isResourceField(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 512 && value.trim().length > 0
}

export const resourceFieldSchema = v.custom<string>(isResourceField, '缺少有效的資源識別')

export function resourceFields<K extends string>(
  input: unknown,
  keys: readonly K[],
): Record<K, string> {
  const fields: Record<string, string> = {}
  for (const key of keys) {
    const value: unknown =
      input && typeof input === 'object' && Object.hasOwn(input, key)
        ? Reflect.get(input, key)
        : undefined
    if (!isResourceField(value)) throw new Error('缺少有效的資源識別')
    fields[key] = value
  }
  return fields as Record<K, string>
}

export function expectedActor(input: unknown): { expectedSubject?: string } {
  return input && typeof input === 'object' && 'expectedSubject' in input
    ? resourceFields(input, ['expectedSubject'])
    : {}
}

/** Adapts validated resource fields to an existing source-owned parser without adding business policy. */
export function parsedResourceInput<const Entries extends v.ObjectEntries, Output>(
  entries: Entries,
  parse: (value: unknown) => Output,
) {
  return v.pipe(
    v.looseObject(entries),
    v.rawTransform(({ dataset, addIssue, NEVER }) => {
      try {
        return parse(dataset.value)
      } catch {
        addIssue({ message: '無效的操作輸入' })
        return NEVER
      }
    }),
  )
}
