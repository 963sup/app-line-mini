import { maxFileBytes, validExtractionSources } from '../contracts/resource-public.api.ts'
import type { ExtractionSource } from '../contracts/resource-public.api.ts'

type Items = { items: Array<{ name: string; unit: string; quantity: string }> }

/** Preflight the entire batch before any external call. Never publish a partial preview. */
export async function extractWorkItems<TFailure extends { status: string } = never>(
  sources: Array<ExtractionSource>,
  ports: {
    failure?: (error: unknown) => TFailure
    canWrite: () => Promise<boolean>
    read: (source: ExtractionSource) => Promise<Uint8Array | undefined>
    recognize: (bytes: Uint8Array, source: ExtractionSource) => Promise<Items>
  },
) {
  try {
    if (!validExtractionSources(sources)) return { status: 'invalid' } as const
    if (!(await ports.canWrite())) return { status: 'forbidden' } as const
    const inputs = []
    for (const [sourceIndex, source] of sources.entries()) {
      const bytes = await ports.read(source)
      if (!bytes) return { status: 'not-found', sourceIndex } as const
      if (bytes.length > maxFileBytes || new TextDecoder().decode(bytes.subarray(0, 5)) !== '%PDF-')
        return { status: 'invalid', sourceIndex } as const
      inputs.push({ source, bytes })
    }
    const groups = []
    for (const { source, bytes } of inputs) {
      if (!(await ports.canWrite())) return { status: 'forbidden' } as const
      const { items } = await ports.recognize(bytes, source)
      groups.push({ source, items })
    }
    if (!(await ports.canWrite())) return { status: 'forbidden' } as const
    return { status: 'ok', groups } as const
  } catch (error) {
    if (!ports.failure) throw error
    return ports.failure(error)
  }
}

/** Bind a single batch to the first authorized generation. Re-read permission at each checkpoint. */
export function extractionWriter(
  ownerId: string,
  read: () => Promise<
    { canWrite: boolean; archived: boolean; ownerId: string; ownerGeneration: number } | undefined
  >,
) {
  let generation: number | undefined
  return async () => {
    const access = await read()
    if (!access?.canWrite || access.archived || access.ownerId !== ownerId) return false
    generation ??= access.ownerGeneration
    return generation === access.ownerGeneration
  }
}
