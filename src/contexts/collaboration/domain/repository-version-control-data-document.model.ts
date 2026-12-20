import { readBlocks } from './repository-version-control-blocks.model.ts'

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
