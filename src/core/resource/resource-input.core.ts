import * as v from 'valibot'

export function publicSearch(input: unknown, keys: ReadonlyArray<string>): Record<string, string> {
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

function isNotDotSegment(value: string) {
  return value !== '.' && value !== '..'
}

/** A single path segment. Preserve the original spelling, including non-ASCII characters. */
export const resourceSegmentSchema = v.pipe(
  v.string(),
  v.regex(/^[^/]{1,128}$/),
  v.check(isNotDotSegment),
)

/** The narrower identifier alphabet required by contracts that reference fixed resources. */
export const asciiResourceIdSchema = v.pipe(
  v.string(),
  v.regex(/^[A-Za-z0-9_:.-]{1,128}$/),
  v.check(isNotDotSegment),
)

export function resourceFields<TKey extends string>(
  input: unknown,
  keys: ReadonlyArray<TKey>,
): Record<TKey, string> {
  const fields: Record<string, string> = {}
  for (const key of keys) {
    const value: unknown =
      input && typeof input === 'object' && Object.hasOwn(input, key)
        ? Reflect.get(input, key)
        : undefined
    if (!isResourceField(value)) throw new Error('缺少有效的資源識別')
    fields[key] = value
  }
  return fields
}

export function expectedActor(input: unknown): { expectedSubject?: string } {
  return input && typeof input === 'object' && 'expectedSubject' in input
    ? resourceFields(input, ['expectedSubject'])
    : {}
}

/** Adapts validated resource fields to an existing source-owned parser without adding business policy. */
export function parsedResourceInput<const TEntries extends v.ObjectEntries, TOutput>(
  entries: TEntries,
  parse: (value: unknown) => TOutput,
): v.SchemaWithPipe<
  readonly [
    v.LooseObjectSchema<TEntries, undefined>,
    v.RawTransformAction<v.InferOutput<v.LooseObjectSchema<TEntries, undefined>>, TOutput>,
  ]
> {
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

/** Both containers use the same optimistic visibility command and response. */
export const visibilityInput = v.object({
  subject: resourceFieldSchema,
  id: resourceFieldSchema,
  ownerId: resourceFieldSchema,
  version: v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(2147483646)),
  visible: v.boolean(),
})
export const visibilityOutput = v.object({
  status: v.picklist(['ok', 'conflict', 'forbidden', 'unauthenticated']),
})
export type VisibilityChange = v.InferOutput<typeof visibilityInput>
