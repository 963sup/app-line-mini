import type { ResourceRef } from '../../../core/resource/resource-ref.core.ts'

export type LabelDetails = Readonly<{ name: string; color: string; description?: string }>
export function normalizeLabel<T extends LabelDetails>(input: T) {
  const name = input.name.trim()
  const color = input.color.replace(/^#/, '').toLowerCase()
  if (!name || !/^[0-9a-f]{6}$/.test(color))
    throw new Error('Label needs a name and a six-digit hex color')
  return { ...input, name, color }
}

export type LabelTarget = ResourceRef<'issue' | 'discussion'>
