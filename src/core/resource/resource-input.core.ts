export function isResourceField(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 512 && value.trim().length > 0
}

export const missingResourceField = '缺少有效的資源識別'

export function isResourceSegment(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 128 &&
    !value.includes('/') &&
    value !== '.' &&
    value !== '..'
  )
}
export function isAsciiResourceId(value: unknown): value is string {
  return isResourceSegment(value) && /^[A-Za-z0-9_:.-]+$/.test(value)
}

/** A rejected legacy parser must not throw through a validation boundary. */
export function tryResourceInput<T extends object>(parse: (input: unknown) => T) {
  return (input: unknown): T | undefined => {
    try {
      return parse(input)
    } catch {
      return undefined
    }
  }
}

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
    if (!isResourceField(value)) throw new Error(missingResourceField)
    fields[key] = value
  }
  return fields
}

export function expectedActor(input: unknown): { expectedSubject?: string } {
  return input && typeof input === 'object' && 'expectedSubject' in input
    ? resourceFields(input, ['expectedSubject'])
    : {}
}
