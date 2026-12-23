import * as v from 'valibot'
import { createHash } from 'node:crypto'

type Source = { fileId: string; revisionId: string }
type Items = { items: Array<{ name: string; unit: string; quantity: string }> }
type Errors = {
  storageStatus: (error: unknown) => number | undefined
  missingOutput: (error: unknown) => boolean
}
type Stage = 'access' | 'metadata' | 'storage' | 'stream' | 'recognition'

/** Flatten wrapped PDF cells before applying the strict single-line preview contract. */
function parseWorkItems(raw: unknown, workItems: v.GenericSchema<unknown, Items>) {
  const cell = v.pipe(
    v.string(),
    v.transform((text) => text.replace(/[\r\n]+/g, ' ')),
  )
  const table = v.parse(
    v.strictObject({ items: v.array(v.strictObject({ name: cell, unit: cell, quantity: cell })) }),
    raw,
  )
  return v.parse(workItems, table)
}

/** Return only safe recovery codes. Provider responses can contain document text. */
function extractionFailure(stage: Stage, error: unknown, errors: Errors) {
  if (error instanceof Error && error.name === 'TimeoutError') return 'timeout'
  if (stage === 'access') return 'access-unavailable'
  if (stage === 'metadata') return 'metadata-unavailable'
  if (stage === 'stream') return 'incomplete-file'
  if (stage === 'storage') {
    const code = errors.storageStatus(error)
    if (code !== undefined) {
      if (code === 404) return 'not-found'
      if (code === 401 || code === 403) return 'storage-denied'
    }
    return 'storage'
  }
  if (
    error === 401 ||
    error === 403 ||
    error === 404 ||
    (error instanceof Error && error.message === 'provider-auth')
  )
    return 'provider-auth'
  if (error === 429) return 'rate-limit'
  if (error === 400 || error === 413 || error === 422) return 'pdf-rejected'
  if (v.isValiError(error)) {
    if (error.issues.some((i) => i.type === 'max_length' && Array.isArray(i.input)))
      return 'too-many-items'
    return 'invalid-output'
  }
  if (error instanceof SyntaxError || errors.missingOutput(error)) return 'invalid-output'
  return 'provider-unavailable'
}

/** Keep one deadline and a redacted provider failure position for the entire batch. */
export function workItemExtraction(
  sources: ReadonlyArray<Source>,
  ports: Errors & {
    localPdf?: string
    access: () => Promise<boolean>
    resolve: (source: Source) => Promise<{ path: string; size: number; sha256: string } | undefined>
    load: (path: string, signal: AbortSignal) => Promise<Response>
    bytes: (response: Response) => Promise<Uint8Array | null>
    configured: () => boolean
    recognize: (file: File, signal: AbortSignal) => Promise<unknown>
    schema: v.GenericSchema<unknown, Items>
  },
) {
  const signal = AbortSignal.timeout(240_000)
  let stage: Stage = 'access'
  let sourceIndex: number | undefined
  return {
    canWrite: () => {
      stage = 'access'
      sourceIndex = undefined
      signal.throwIfAborted()
      return ports.access()
    },
    read: async (source: Source) => {
      stage = 'metadata'
      sourceIndex = sources.indexOf(source)
      if (ports.localPdf !== undefined) {
        const bytes = Buffer.from(ports.localPdf, 'base64')
        const digest = createHash('sha256').update(bytes).digest('hex')
        if (sources.length !== 1 || digest !== source.fileId || digest !== source.revisionId) return
        return bytes
      }
      const file = await ports.resolve(source)
      if (!file) return
      stage = 'storage'
      const response = await ports.load(file.path, signal)
      stage = 'stream'
      const bytes = await ports.bytes(response)
      if (
        !bytes ||
        bytes.length !== file.size ||
        createHash('sha256').update(bytes).digest('hex') !== file.sha256
      )
        throw new Error('File integrity check failed')
      return bytes
    },
    recognize: async (bytes: Uint8Array, source: Source) => {
      stage = 'recognition'
      sourceIndex = sources.indexOf(source)
      if (!ports.configured()) throw new Error('provider-auth')
      const raw = await ports.recognize(
        new File([new Uint8Array(bytes)], 'source.pdf', { type: 'application/pdf' }),
        signal,
      )
      return parseWorkItems(raw, ports.schema)
    },
    failure(error: unknown) {
      const status = extractionFailure(stage, error, ports)
      console.warn('content.file.extractWorkItems', {
        stage,
        status,
        sourceIndex,
        http: ports.storageStatus(error) ?? (typeof error === 'number' ? error : undefined),
      })
      return { status, sourceIndex } as const
    },
  }
}
