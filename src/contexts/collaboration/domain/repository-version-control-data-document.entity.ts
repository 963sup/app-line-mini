import { readBlocks } from './repository-version-control-blocks.vo.ts'

/** Beyond this point version storage shares the body across repeated snapshot entries. */
export const inlineVersionUnits = 1024

/** Missing format in historical commits denotes plain text. */
export const dataFormats = ['text', 'object', 'list', 'blocks'] as const
export type DataFormat = (typeof dataFormats)[number]

/** Validate the declared JSON root without rewriting source, number precision or order. */
export function isValidDataSource(content: string, format: DataFormat = 'text'): boolean {
  if (typeof content !== 'string') return false
  if (!dataFormats.includes(format)) return false
  if (format === 'text') return true
  if (format === 'blocks') return readBlocks(content) !== undefined
  try {
    const value: unknown = JSON.parse(content)
    return format === 'list'
      ? Array.isArray(value)
      : value !== null && typeof value === 'object' && !Array.isArray(value)
  } catch {
    return false
  }
}

const documentTypes: Record<string, string> = {
  ts: 'TypeScript',
  tsx: 'TypeScript',
  js: 'JavaScript',
  py: 'Python',
  go: 'Go',
  json: 'JSON',
  md: 'Markdown',
  css: 'CSS',
  html: 'HTML',
  sql: 'SQL',
  java: 'Java',
  rs: 'Rust',
}

/** Sum UTF-8 bytes of data documents in one authorized snapshot, ignoring external references. */
export function snapshotLanguages(
  snapshot: ReadonlyArray<
    | { kind: 'file' | 'wiki' }
    | { kind: 'data'; resourceId: string; format?: string; content: string }
  >,
) {
  const languages: Record<string, number> = {}
  const encoder = new TextEncoder()
  for (const entry of snapshot) {
    if (entry.kind !== 'data') continue
    const ext = entry.resourceId.split('.').at(-1)?.toLowerCase()
    const key =
      ext && entry.resourceId.includes('.') && Object.hasOwn(documentTypes, ext)
        ? documentTypes[ext]
        : entry.format && entry.format !== 'text'
          ? 'JSON'
          : 'Text'
    languages[key] = (languages[key] ?? 0) + encoder.encode(entry.content).length
  }
  return languages
}
