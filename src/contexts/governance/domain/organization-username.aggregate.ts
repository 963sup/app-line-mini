import { isOrganizationId } from './organization-account-governed-account.entity.ts'
import { sameResourceRef } from '../../../core/resource/resource-ref.core.ts'
import type { ResourceRef } from '../../../core/resource/resource-ref.core.ts'

/** Public names span both kinds. The account ID is stable across renames. */
export type UsernameTarget = ResourceRef<'User' | 'Organization'>
export type UsernameState = Readonly<{ name: string | null; version: number }>
export type UsernameIntent = { target: UsernameTarget; name: string; expectedVersion: number }
export type UsernameReceipt = UsernameIntent & Readonly<{ version: number }>

/**
 * Reconcile an authorized intent before comparing versions. A replay reports the original
 * outcome even after later renames, and must never restore that old name.
 */
export function decideUsername(
  intent: UsernameIntent,
  current: UsernameState,
  bindings: NameBindings,
  receipt: UsernameReceipt | undefined,
):
  | { status: 'invalid' | 'conflict' | 'inconsistent' }
  | { status: 'bind' | 'unchanged' | 'replay'; version: number } {
  return decideName('platform', intent, current, bindings, receipt)
}
type Intent = Omit<UsernameIntent, 'target'> & {
  target: UsernameTarget | ResourceRef<'Repository' | 'Team' | 'Enterprise'>
}
export function decideName(
  scope: Namespace,
  intent: Intent,
  current: UsernameState,
  bindings: NameBindings,
  receipt: (Intent & { version: number }) | undefined,
): ReturnType<typeof decideUsername> {
  const { target, name, expectedVersion } = intent
  const plan = planNameChange(scope, target, current.name, name, bindings)
  if (plan.status === 'inconsistent' || plan.status === 'invalid') return plan
  if (receipt) {
    if (
      !sameResourceRef(receipt.target, target) ||
      receipt.name !== name ||
      receipt.expectedVersion !== expectedVersion
    )
      return { status: 'conflict' }
    if (
      receipt.version > current.version ||
      plan.status === 'conflict' ||
      (plan.status === 'bind' && !bindings.get(plan.key))
    )
      return { status: 'inconsistent' }
    return { status: 'replay', version: receipt.version }
  }
  if (expectedVersion !== current.version || plan.status === 'conflict')
    return { status: 'conflict' }
  const version = current.version + (plan.status === 'bind' ? 1 : 0)
  if (!Number.isSafeInteger(version)) return { status: 'inconsistent' }
  return { status: plan.status, version }
}

/** Admit only a single Firebase UID or an existing-format Organization ID. Strip extra properties. */
export function usernameTarget(value: unknown): UsernameTarget | undefined {
  if (!value || typeof value !== 'object' || !('kind' in value) || !('id' in value)) return
  const { kind, id } = value
  if (kind === 'Organization' && isOrganizationId(id)) return { kind, id }
  if (
    kind === 'User' &&
    typeof id === 'string' &&
    id.trim() &&
    /^[^/]{1,128}$/.test(id) &&
    id !== '.' &&
    id !== '..'
  )
    return { kind, id }
}

// Static root routes take precedence over public names.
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

type Target = UsernameTarget | ResourceRef<'Repository' | 'Team' | 'Enterprise'>

/** Null records a confirmed vacant key. An absent map entry means the key was not read. */
export type NameBindings = ReadonlyMap<string, Target | null>

/** Users and organizations compete for the same root. Child names follow the stable owner. */
export type Namespace =
  | 'platform'
  | Readonly<{ owner: UsernameTarget; collection: 'Repository' }>
  | Readonly<{ owner: ResourceRef<'Organization' | 'Enterprise'>; collection: 'Team' }>
  | Readonly<{ owner: Readonly<{ kind: 'Platform'; id: 'enterprises' }>; collection: 'Enterprise' }>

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
