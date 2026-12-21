import { permitsOwnerAction } from '../domain/organization-ownership.policy.ts'
import type { OwnershipFacts } from '../domain/organization-ownership.policy.ts'
import type { UsernameTarget } from '../domain/organization-account-addressing.aggregate.ts'
import type { UsernameStore } from '../ports/outbound/organization-username-store.out-port.ts'

/** Recheck actor existence and effective ownership even on receipt replay and historical reads. */
export async function managedUsername(
  subject: string,
  target: UsernameTarget,
  store: Pick<UsernameStore, 'account'>,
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
