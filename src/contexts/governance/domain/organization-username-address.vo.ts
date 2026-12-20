import { namespaceEntry } from '../../../core/resource/resource-namespace.core.ts'
import type { UsernameTarget } from './organization-username.aggregate.ts'
import type { Namespace } from '../../../core/resource/resource-namespace.core.ts'

export const addressBatchLimit = 100
export type AddressTarget =
  | UsernameTarget
  | Readonly<{ kind: 'Repository' | 'Team'; ownerId: string; id: string }>
export type PublicAddress = Readonly<{ username: string; slug: string | null }>
export type ChildScope = Exclude<Namespace, 'platform'>

/** Storage-independent identity shared by slug claims, alias verification and bulk reads. */
export function slugTarget(
  { owner, collection }: ChildScope,
  { id, generation }: { id: string; generation: string },
) {
  return {
    kind: collection,
    id: JSON.stringify([owner.kind, owner.id, collection, id, generation]),
  }
}

export function initialAddress(
  scope: ChildScope,
  binding: { id: string; generation: string },
  displayName: string,
) {
  const name = namespaceEntry(scope, displayName.trim().replace(/ +/g, '-'))
  if (name) return { ...name, target: slugTarget(scope, binding) }
}
