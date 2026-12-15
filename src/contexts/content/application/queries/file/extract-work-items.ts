import { maxFileBytes } from '../../../domain/file/file.ts'
import { validExtractionSources } from '../../../domain/file/extraction-sources.ts'
import type { ExtractionSource as Source } from '../../../domain/file/extraction-sources.ts'

type Items = { items: Array<{ name: string; unit: string; quantity: string }> }

/** Preflight the entire batch before any external call. Never publish a partial preview. */
export async function extractWorkItems(
  sources: Array<Source>,
  ports: {
    canWrite: () => Promise<boolean>
    read: (source: Source) => Promise<Uint8Array | undefined>
    recognize: (bytes: Uint8Array, source: Source) => Promise<Items>
  },
) {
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
}
