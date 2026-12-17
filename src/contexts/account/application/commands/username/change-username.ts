import { namespaceEntry } from '../../../../../core/resource/namespace.ts'
import { matchesRequiredSubject } from '../../../../../core/authorization/expected-subject.ts'
import { decideUsername } from '../../../domain/username/username.ts'
import type { UsernameTarget } from '../../../domain/username/username.ts'
import type { OwnershipFacts } from '../../../../relationship/contracts/index.ts'
import type { UsernameStore } from '../../ports/out/username/username-store.ts'
import { managedUsername, usernameBindings } from '../../services/username/username.ts'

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
  mayManage: (subject: string, facts: OwnershipFacts) => boolean,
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
