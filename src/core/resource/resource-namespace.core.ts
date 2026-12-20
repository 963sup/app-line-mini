import { sameResourceRef } from './resource-ref.core.ts'
import type { ResourceRef } from './resource-ref.core.ts'

// Static root routes take precedence. The architecture check detects new collisions.
const reserved: ReadonlyArray<string> = [
  'api',
  'announcements',
  'assets',
  'browse',
  'calendar',
  'chat-import',
  'dashboard',
  'enterprises',
  'explore',
  'feed',
  'finance',
  'geolocation',
  'gists',
  'home',
  'notifications',
  'organizations',
  'orgs',
  'points',
  'profile',
  'projects',
  'quick',
  'reminders',
  'repositories',
  'rich-menu',
  'search',
  'settings',
  'sponsors',
  'tasks',
  'templates',
  'tools', // Retired root: do not let old public links resolve to an account.
  'users',
]

/** Parse one decoded public account segment. Check ASCII before folding case. */
export function parseUsername(value: unknown): string | undefined {
  if (
    typeof value !== 'string' ||
    value.length > 39 ||
    !/^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/.test(value)
  )
    return undefined
  const name = value.toLowerCase()
  return reserved.includes(name) ? undefined : name
}

/** Parse a new repository or team segment. Wiki paths retain their own Unicode contract. */
export function parseSlug(value: unknown): string | undefined {
  if (
    typeof value !== 'string' ||
    value.length > 100 ||
    !/^[A-Za-z0-9]+(?:[-_][A-Za-z0-9]+)*$/.test(value)
  )
    return undefined
  return value.toLowerCase()
}

type Account = ResourceRef<'User' | 'Organization'>
type Target = Account | ResourceRef<'Repository' | 'Team' | 'Enterprise'>

/** Null records a confirmed vacant key. An absent map entry means the key was not read. */
export type NameBindings = ReadonlyMap<string, Target | null>

/** Users and organizations compete for the same root. Child names follow the stable owner. */
export type Namespace =
  | 'platform'
  | { owner: Account; collection: 'Repository' }
  | { owner: ResourceRef<'Organization' | 'Enterprise'>; collection: 'Team' }
  | { owner: { kind: 'Platform'; id: 'enterprises' }; collection: 'Enterprise' }

/** Return the normalized name and its logical uniqueness key, never a storage path. */
export function namespaceEntry(scope: Namespace, value: unknown) {
  if (scope === 'platform') {
    const name = parseUsername(value)
    if (!name) return undefined
    return { name, key: JSON.stringify(['platform', name]) }
  }
  const name = parseSlug(value)
  if (!name || !scope.owner.id.trim()) return undefined
  return { name, key: JSON.stringify([scope.owner.kind, scope.owner.id, scope.collection, name]) }
}

function accepts(scope: Namespace, target: Target) {
  return (
    target.id.trim().length > 0 &&
    (scope === 'platform'
      ? target.kind === 'User' || target.kind === 'Organization'
      : target.kind === scope.collection)
  )
}

/**
 * Evaluate a claim or rename against a consistent source snapshot. Null means first assignment.
 * The caller must read both keys, retain the previous binding and atomically commit the new
 * binding and canonical name. A plan grants neither ownership nor permission.
 */
export function planNameChange(
  scope: Namespace,
  target: Target,
  currentName: string | null,
  requested: unknown,
  bindings: NameBindings,
) {
  const next = namespaceEntry(scope, requested)
  if (!next || !accepts(scope, target)) return { status: 'invalid' } as const
  if (currentName !== null) {
    const current = namespaceEntry(scope, currentName)
    const bound = current && bindings.get(current.key)
    if (!bound || current.name !== currentName || !sameResourceRef(bound, target))
      return { status: 'inconsistent' } as const
    if (currentName === next.name) return { status: 'unchanged' } as const
  }
  const taken = bindings.get(next.key)
  if (taken === undefined) return { status: 'inconsistent' } as const
  if (taken && !sameResourceRef(taken, target)) return { status: 'conflict' } as const
  if (taken && currentName === null) return { status: 'inconsistent' } as const
  return { status: 'bind', ...next, target } as const
}

/**
 * Resolve a decoded segment to the source's current name in one hop. Both the requested and
 * canonical keys must point to that same live target. Only return a segment, never a URL.
 */
export function resolveName(
  scope: Namespace,
  requested: unknown,
  current: { target: Target; name: string } | undefined,
  bindings: NameBindings,
) {
  if (!current || !accepts(scope, current.target)) return undefined
  const entry = namespaceEntry(scope, requested)
  const canonical = namespaceEntry(scope, current.name)
  if (!entry || !canonical || canonical.name !== current.name) return undefined
  for (const key of [entry.key, canonical.key]) {
    const bound = bindings.get(key)
    if (!bound || !sameResourceRef(bound, current.target)) return undefined
  }
  return {
    status: requested === current.name ? 'current' : 'redirect',
    name: current.name,
  } as const
}
