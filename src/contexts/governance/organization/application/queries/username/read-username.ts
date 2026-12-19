import { canReadPublicProfile } from '../../../domain/account/access-account.ts'
import { isAccountMember } from '../../../domain/membership/membership.ts'
import type { UnitOfWork } from '../../../../../../core/transaction/unit-of-work.ts'
import type { TransactionScope } from '../../../../../../core/transaction/scope.ts'
import { usernameTarget } from '../../../domain/username/username.ts'
import { parseUsername, resolveName } from '../../../../../../core/resource/namespace.ts'
import type { UsernameTarget } from '../../../domain/username/username.ts'
import type { OwnershipFacts } from '../../../domain/ownership/ownership.ts'
import type { UsernameStore } from '../../ports/out/username/username-store.ts'
import { managedUsername } from '../../services/username/username.ts'
import { usernameBindings } from '../../ports/out/username/username-store.ts'

/** Owner-only lookup by stable identity or present/historical name. Never disclose another owner's alias. */
export async function readUsername(
  subject: string,
  lookup: UsernameTarget | string,
  store: UsernameStore,
  mayManage?: (subject: string, facts: OwnershipFacts) => boolean,
) {
  const missing = { status: 'not-found' } as const
  const name = typeof lookup === 'string' ? parseUsername(lookup) : undefined
  const target = typeof lookup === 'string' ? name && (await store.binding(name)) : lookup
  if (!target) return missing
  const current = await managedUsername(subject, target, store, mayManage)
  if (!current) return missing
  if (current.name === null)
    return typeof lookup === 'string' ? missing : ({ status: 'unassigned', version: 0 } as const)
  const requested = typeof lookup === 'string' ? lookup : current.name
  const bindings = await usernameBindings(
    store,
    current.name,
    requested,
    typeof lookup === 'string' ? target : undefined,
  )
  const resolved = resolveName('platform', requested, { target, name: current.name }, bindings)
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
  store: UsernameStore,
  canReadProfile?: (subject: string) => boolean,
  isMember?: (subject: string, facts: OwnershipFacts) => boolean,
) {
  const missing = { status: 'not-found' } as const
  const name = parseUsername(requested)
  if (!name) return missing
  const target = await store.binding(name)
  if (!target) return missing
  const account = await store.account(target)
  if (!account?.current.name) return missing
  if (
    target.kind === 'Organization'
      ? !account.ownership ||
        !isAccountMember(subject, account.ownership) ||
        (isMember && !isMember(subject, account.ownership))
      : !canReadPublicProfile(subject) || (canReadProfile && !canReadProfile(subject))
  )
    return missing
  if (
    (target.kind !== 'User' || target.id !== subject) &&
    !(await store.account({ kind: 'User', id: subject }))
  )
    return missing
  const current = account.current.name
  const bindings = await usernameBindings(store, current, requested, target)
  const result = resolveName('platform', requested, { target, name: current }, bindings)
  return result ? ({ status: result.status, username: result.name, target } as const) : missing
}

/** Internal lookup only. Project a title only after checking the requested resource in the same snapshot. */
export async function boundUsername(requested: string, store: UsernameStore) {
  const name = parseUsername(requested)
  if (!name) return
  const target = await store.binding(name)
  if (!target) return
  const current = (await store.account(target))?.current.name
  if (!current) return
  const bindings = await usernameBindings(store, current, requested, target)
  const result = resolveName('platform', requested, { target, name: current }, bindings)
  if (result) return { target, username: result.name }
}

/** Only an admitted stable target or alias may start an owner lookup. */
export async function lookupManagedUsername(
  subject: string,
  lookup: UsernameTarget | string,
  snapshot: UnitOfWork['run'],
  names: (scope: TransactionScope) => UsernameStore,
) {
  const target = typeof lookup === 'string' ? lookup : usernameTarget(lookup)
  if (!target) return { status: 'not-found' } as const
  return snapshot((scope) => readUsername(subject, target, names(scope)))
}
