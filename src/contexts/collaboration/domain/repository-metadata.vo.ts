import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'

export type RepositoryMetadata = Readonly<{
  version: number
  topics: ReadonlyArray<string>
  properties: ReadonlyArray<{ name: string; value: string }>
  isTemplate: boolean
}>
export const emptyMetadata: RepositoryMetadata = {
  version: 0,
  topics: [],
  properties: [],
  isTemplate: false,
}
export type MetadataIntent =
  | { action: 'set-topics'; topics: Array<string> }
  | { action: 'set-properties'; properties: Array<{ name: string; value: string | null }> }
  | { action: 'set-template'; enabled: boolean }

export function normalizeTopics(names: ReadonlyArray<string>) {
  return [...new Set(names.map((t) => t.trim().toLowerCase()))].sort()
}
/** Repository-local metadata; organization-wide property definitions are a separate policy. */
export function changeMetadata(
  current: RepositoryMetadata,
  expectedVersion: number,
  intent: MetadataIntent,
): RepositoryMetadata | undefined {
  if (current.version !== expectedVersion || !canAdvanceVersion(expectedVersion)) return
  const version = current.version + 1
  if (intent.action === 'set-topics') {
    const topics = normalizeTopics(intent.topics)
    if (topics.length > 20 || topics.some((t) => !/^[a-z0-9][a-z0-9-]{0,49}$/.test(t))) return
    return { ...current, version, topics }
  }
  if (intent.action === 'set-properties') {
    const updates = new Set<string>()
    const values = new Map(current.properties.map((p) => [p.name, p.value]))
    for (const field of intent.properties) {
      const name = field.name.trim()
      if (updates.has(name) || !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(name)) return
      updates.add(name)
      if (field.value === null) values.delete(name)
      else {
        const value = field.value.trim()
        if (!value || value.length > 512) return
        values.set(name, value)
      }
    }
    if (values.size > 20) return
    const props = Array.from(values, ([name, value]) => ({ name, value }))
    return { ...current, version, properties: props.sort((a, b) => a.name.localeCompare(b.name)) }
  }
  return { ...current, version, isTemplate: intent.enabled }
}
