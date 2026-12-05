export async function jsonEndpoint<I, O extends { status: string }>(
  request: Request,
  parse: (value: unknown) => I,
  invoke: (input: I) => O | Promise<O>,
  errors: Readonly<Record<string, number>> = {},
) {
  const headers = { 'cache-control': 'private, no-store' }
  let input: I
  try {
    const value =
      request.method === 'GET'
        ? Object.fromEntries(new URL(request.url).searchParams)
        : await request.json()
    input = parse(value)
  } catch {
    return Response.json({ status: 'invalid' }, { status: 400, headers })
  }
  const result = await invoke(input)
  const status =
    result.status === 'unauthenticated'
      ? 401
      : result.status === 'forbidden'
        ? 403
        : result.status === 'invalid'
          ? 400
          : result.status === 'conflict'
            ? 409
            : result.status === 'not-found'
              ? 404
              : Object.hasOwn(errors, result.status)
                ? errors[result.status]
                : 200
  return Response.json(result, { headers, status })
}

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

// Explicit HTTP-only features use the browser transport. RPC pages call their Server Function.
type Json = null | boolean | number | string | Json[] | { [key: string]: Json }
export type OperationResult = { status: string; [field: string]: Json }

export function requestStatus(
  path: string,
  method: 'GET',
  data: Record<string, string>,
): Promise<OperationResult>
export function requestStatus(path: string, method: 'POST', data: unknown): Promise<OperationResult>
export async function requestStatus(path: string, method: 'GET' | 'POST', data: unknown) {
  let response: Response
  if (method === 'GET') {
    const query = new URLSearchParams(data as Record<string, string>).toString()
    response = await fetch(query ? path + '?' + query : path)
  } else {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(data),
    })
  }
  const result: unknown = await response.json()
  if (
    !result ||
    typeof result !== 'object' ||
    !('status' in result) ||
    typeof result.status !== 'string'
  ) {
    throw new Error('無效的 API 回應')
  }
  return result as OperationResult
}

export function isResourceField(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 512 && value.trim().length > 0
}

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
    if (!isResourceField(value))
      throw new Error('缺少有效的資源識別')
    fields[key] = value
  }
  return fields as Record<K, string>
}

export function expectedActor(input: unknown): { expectedSubject?: string } {
  return input && typeof input === 'object' && 'expectedSubject' in input
    ? resourceFields(input, ['expectedSubject'])
    : {}
}
