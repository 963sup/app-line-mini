import {
  namespaceEntry,
  resolveName,
} from '../../domain/organization-account-addressing.aggregate.ts'
import type {
  UsernameReceipt,
  UsernameState,
  UsernameTarget,
} from '../../domain/organization-account-addressing.aggregate.ts'
import type { OwnershipFacts } from '../../domain/organization-ownership.policy.ts'

/** All reads and staged writes share one transaction attempt. Missing bindings mean confirmed vacancy. */
export interface UsernameStore {
  account: (
    target: UsernameTarget,
  ) => Promise<{ current: UsernameState; ownership?: OwnershipFacts } | undefined>
  binding: (name: string) => Promise<UsernameTarget | null>
  receipt: (subject: string, requestId: string) => Promise<UsernameReceipt | undefined>
  reserve: (name: string, target: UsernameTarget) => void
  update: (target: UsernameTarget, current: UsernameState) => void
  record: (subject: string, requestId: string, receipt: UsernameReceipt) => void
}

/**
 * Resolve a username within the caller's snapshot. Receipt history and mutations
 * are reserved for the command that claims a name.
 */
export type UsernameReader = Pick<UsernameStore, 'account' | 'binding'>

/** Read only the distinct canonical and requested keys. Preserve null versus an unread key. */
export async function usernameBindings(
  store: Pick<UsernameStore, 'binding'>,
  current: string | null,
  requested: string,
  requestedTarget?: UsernameTarget,
) {
  const bindings = new Map<string, UsernameTarget | null>()
  const first = namespaceEntry('platform', requested)
  if (first && requestedTarget) bindings.set(first.key, requestedTarget)
  for (const value of [current, requested]) {
    const entry = namespaceEntry('platform', value)
    if (entry && !bindings.has(entry.key)) bindings.set(entry.key, await store.binding(entry.name))
  }
  return bindings
}

/** Verify canonical and requested keys together. A stable-id lookup has no pre-read binding. */
export async function verifiedName(
  store: Pick<UsernameReader, 'binding'>,
  target: UsernameTarget,
  name: string,
  alias?: string,
) {
  const requested = alias ?? name
  const bindings = await usernameBindings(
    store,
    name,
    requested,
    alias === undefined ? undefined : target,
  )
  return resolveName('platform', requested, { target, name }, bindings)
}

/** Internal source reference only. The calling operation must authorize the resource independently. */
export async function currentOwnerLogin(target: UsernameTarget, store: UsernameReader) {
  const name = (await store.account(target))?.current.name
  if (!name) return
  const verified = await verifiedName(store, target, name)
  return verified?.status === 'current' ? verified.name : undefined
}
