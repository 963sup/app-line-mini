import { canResolveUsername } from '../domain/organization-username-address-access.policy.ts'
import type { UnitOfWork } from '../../../core/transaction/transaction-unit-of-work.core.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { usernameTarget } from '../domain/organization-username.aggregate.ts'
import { parseUsername, resolveName } from '../../../core/resource/resource-namespace.core.ts'
import type { UsernameTarget } from '../domain/organization-username.aggregate.ts'
import type { OwnershipFacts } from '../domain/organization-ownership.policy.ts'
import type { UsernameReader } from '../ports/outbound/organization-username-store.out-port.ts'
import { managedUsername } from './organization-username.service.ts'
import { usernameBindings } from '../ports/outbound/organization-username-store.out-port.ts'

async function aliasTarget(requested: string, store: Pick<UsernameReader, 'binding'>) {
  const name = parseUsername(requested)
  if (name) return store.binding(name)
}

/** Verify canonical and requested keys together. A stable-id lookup has no pre-read binding. */
async function verifiedName(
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

/** Owner-only lookup by stable identity or present/historical name. Never disclose another owner's alias. */
export async function readUsername(
  subject: string,
  lookup: UsernameTarget | string,
  store: UsernameReader,
  mayManage?: (subject: string, facts: OwnershipFacts) => boolean,
) {
  const missing = { status: 'not-found' } as const
  const target = typeof lookup === 'string' ? await aliasTarget(lookup, store) : lookup
  if (!target) return missing
  const current = await managedUsername(subject, target, store, mayManage)
  if (!current) return missing
  if (current.name === null)
    return typeof lookup === 'string' ? missing : ({ status: 'unassigned', version: 0 } as const)
  const resolved = await verifiedName(
    store,
    target,
    current.name,
    typeof lookup === 'string' ? lookup : undefined,
  )
  if (!resolved) return missing
  return {
    status: resolved.status,
    target,
    username: resolved.name,
    version: current.version,
  } as const
}

/** Public links require a live viewer and current source access, independent of rename rights. */
export async function resolveUsername(
  subject: string,
  requested: string,
  store: UsernameReader,
  canReadProfile?: (subject: string) => boolean,
  isMember?: (subject: string, facts: OwnershipFacts) => boolean,
) {
  const missing = { status: 'not-found' } as const
  const target = await aliasTarget(requested, store)
  if (!target) return missing
  const account = await store.account(target)
  if (!account?.current.name || !canResolveUsername(subject, target, account.ownership))
    return missing
  if (target.kind === 'Organization') {
    if (isMember && (!account.ownership || !isMember(subject, account.ownership))) return missing
  } else if (canReadProfile && !canReadProfile(subject)) return missing
  if (
    (target.kind !== 'User' || target.id !== subject) &&
    !(await store.account({ kind: 'User', id: subject }))
  )
    return missing
  const result = await verifiedName(store, target, account.current.name, requested)
  return result ? ({ status: result.status, username: result.name, target } as const) : missing
}

/** Internal lookup only. Project a title only after checking the requested resource in the same snapshot. */
export async function boundUsername(requested: string, store: UsernameReader) {
  const target = await aliasTarget(requested, store)
  if (!target) return
  const current = (await store.account(target))?.current.name
  if (!current) return
  const result = await verifiedName(store, target, current, requested)
  if (result) return { target, username: result.name }
}

/** Only an admitted stable target or alias may start an owner lookup. */
export async function lookupManagedUsername(
  subject: string,
  lookup: UsernameTarget | string,
  snapshot: UnitOfWork['run'],
  names: (scope: TransactionScope) => UsernameReader,
) {
  const target = typeof lookup === 'string' ? lookup : usernameTarget(lookup)
  if (!target) return { status: 'not-found' } as const
  return snapshot((scope) => readUsername(subject, target, names(scope)))
}
