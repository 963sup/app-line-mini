import type { UnitOfWork } from '../../../core/transaction/transaction-unit-of-work.core.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { decideUsername, usernameTarget } from '../domain/organization-username.aggregate.ts'
import { namespaceEntry } from '../../../core/resource/resource-namespace.core.ts'
import { matchesRequiredSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'
import type { UsernameTarget } from '../domain/organization-username.aggregate.ts'
import type { OwnershipFacts } from '../domain/organization-ownership.policy.ts'
import type { UsernameStore } from '../ports/outbound/organization-username-store.out-port.ts'
import { managedUsername } from './organization-username.service.ts'
import { usernameBindings } from '../ports/outbound/organization-username-store.out-port.ts'

/** One request ID per actor and intent. Version zero designates an account without a name. */
export type UsernameChange = {
  subject: string
  target: UsernameTarget
  username: string
  expectedVersion: number
  requestId: string
}

/** Apply a claim or rename in the caller's transaction. Return only after the outer commit. */
export async function changeUsername(
  subject: string,
  input: UsernameChange,
  store: UsernameStore,
  mayManage?: (subject: string, facts: OwnershipFacts) => boolean,
) {
  if (!matchesRequiredSubject(subject, input.subject)) return { status: 'forbidden' } as const
  const { target, expectedVersion, requestId } = input
  const next = namespaceEntry('platform', input.username)
  if (
    !next ||
    !Number.isSafeInteger(expectedVersion) ||
    expectedVersion < 0 ||
    typeof requestId !== 'string' ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(requestId)
  )
    return { status: 'invalid' } as const
  const current = await managedUsername(subject, target, store, mayManage)
  if (!current) return { status: 'forbidden' } as const
  const intent = { target, name: next.name, expectedVersion }
  const [receipt, bindings] = await Promise.all([
    store.receipt(subject, requestId),
    usernameBindings(store, current.name, next.name),
  ])
  const decision = decideUsername(intent, current, bindings, receipt)
  if (!('version' in decision)) return decision
  const version = decision.version
  if (decision.status === 'bind') {
    if (bindings.get(next.key) === null) store.reserve(next.name, target)
    store.update(target, { name: next.name, version })
  }
  if (decision.status !== 'replay') store.record(subject, requestId, { ...intent, version })
  return { status: 'ok', username: next.name, version } as const
}

/** Normalize the stable account target before opening the claim transaction. Recheck authority on every retry. */
export async function claimUsername(
  subject: string,
  input: UsernameChange,
  work: UnitOfWork,
  names: (scope: TransactionScope) => UsernameStore,
) {
  const target = usernameTarget(input.target)
  if (!target) return { status: 'invalid' } as const
  return work.run((scope) => changeUsername(subject, { ...input, target }, names(scope)))
}
