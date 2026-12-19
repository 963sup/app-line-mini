import { permitsOwnerAction } from '../../../domain/relationship/ownership.ts'
import type { OwnershipFacts } from '../../../domain/relationship/ownership.ts'
import type { UsernameTarget } from '../../../domain/username/username.ts'
import type { UsernameStore } from '../../ports/out/username/username-store.ts'
import { namespaceEntry } from '../../../../../core/resource/namespace.ts'

/** Recheck actor existence and effective ownership even on receipt replay and historical reads. */
export async function managedUsername(
  subject: string,
  target: UsernameTarget,
  store: UsernameStore,
  mayManage?: (subject: string, facts: OwnershipFacts) => boolean,
) {
  if (target.kind === 'User' && target.id !== subject) return
  if (target.kind === 'Organization' && !(await store.account({ kind: 'User', id: subject })))
    return
  const account = await store.account(target)
  if (
    !account ||
    (target.kind === 'Organization' &&
      (!account.ownership || !permitsOwnerAction(subject, account.ownership, mayManage)))
  )
    return
  return account.current
}

/** Read only the distinct canonical and requested keys. Preserve null versus an unread key. */
export async function usernameBindings(
  store: UsernameStore,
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
