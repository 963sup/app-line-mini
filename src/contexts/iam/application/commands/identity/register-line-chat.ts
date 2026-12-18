import type { UnitOfWork } from '../../../../../core/transaction/unit-of-work.ts'
import type { TransactionScope } from '../../../../../core/transaction/scope.ts'
import type { RegistrationStep, RegistrationStore } from '../../ports/out/identity/register-line.ts'
import type {
  RegistrationEvent,
  RegistrationInput,
  RegistrationOffer,
  RegistrationResult,
} from '../../ports/in/identity/register-line-chat.ts'
import { decideUsername } from '../../../domain/username/username.ts'
import { usernameBindings } from '../../services/username/username.ts'

type Pending = Extract<RegistrationStep, { stage: 'confirm' }>

function offer(draft: Pending): RegistrationOffer {
  return {
    status: 'confirm',
    draftId: draft.eventId,
    displayName: draft.displayName,
    username: draft.username,
  }
}

function propose(
  store: RegistrationStore,
  event: RegistrationEvent,
  expires: number,
  displayName: string,
  id: string,
) {
  const username = 'member-' + id.replaceAll('-', '').slice(0, 12).toLowerCase()
  const draft = { ...event, expires, stage: 'confirm' as const, displayName, username }
  store.save(draft)
  return offer(draft)
}

/** A signed private conversation can offer a draft; only its current card can
 * commit name reservation, identity, profile and receipt in the same transaction.
 */
export async function registerLine(
  store: RegistrationStore,
  input: RegistrationInput,
  id: string,
  now: number,
): Promise<Exclude<RegistrationResult, 'created'> | { uid: string }> {
  const { eventId, timestamp } = input
  const ttl = 10 * 60_000
  if (
    !eventId ||
    !Number.isSafeInteger(timestamp) ||
    timestamp > now + 60_000 ||
    timestamp + ttl <= now
  )
    return
  const current = await store.step()
  const event = { eventId, timestamp }
  if (current) {
    if (current.eventId === eventId) {
      if (current.expires <= now) return
      if (current.stage === 'confirm') return offer(current)
      if (current.stage === 'created') {
        const identity = await store.identity()
        if (identity.state === 'registered' && identity.uid === current.uid)
          return { uid: current.uid }
      }
      return
    }
    if (timestamp <= current.timestamp) return
    if (
      current.stage === 'created' &&
      input.kind === 'confirm' &&
      input.draftId === current.draftId &&
      current.expires > now
    ) {
      const identity = await store.identity()
      if (identity.state === 'registered' && identity.uid === current.uid)
        return { uid: current.uid }
      return 'stale'
    }
  }
  if (input.kind === 'start') {
    const identity = await store.identity()
    if (identity.state !== 'unregistered') return identity.state
    const expires = timestamp + ttl
    const name = input.displayName?.trim()
    if (!name || Array.from(name).length > 50 || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(name)) {
      store.save({ ...event, stage: 'closed', expires })
      return 'profileUnavailable'
    }
    return propose(store, event, expires, name, id)
  }
  const typedCancel = input.kind === 'cancel' && input.draftId === undefined
  if (!current || current.stage === 'closed' || current.stage === 'created')
    return typedCancel ? undefined : 'stale'
  const { expires } = current
  if (typedCancel) {
    store.save({ ...event, stage: 'closed', expires })
    return now >= expires ? 'expired' : 'cancelled'
  }
  if (current.stage !== 'confirm' || input.draftId !== current.eventId) return 'stale'
  if (now >= expires || input.kind === 'cancel') {
    store.save({ ...event, stage: 'closed', expires })
    return now >= expires ? 'expired' : 'cancelled'
  }
  const candidate = 'line-' + id
  const name = current.username
  const target = { kind: 'User', id: candidate } as const
  const [identity, bindings] = await Promise.all([
    store.identity(),
    usernameBindings(store.names, null, name),
  ])
  if (identity.state !== 'unregistered') {
    store.save({ ...event, stage: 'closed', expires })
    return identity.state
  }
  const decision = decideUsername(
    { target, name, expectedVersion: 0 },
    { name: null, version: 0 },
    bindings,
    undefined,
  )
  if (decision.status !== 'bind') return propose(store, event, expires, current.displayName, id)
  store.names.reserve(name, target)
  store.create(candidate, current.displayName, name)
  store.save({ ...event, stage: 'created', expires, uid: candidate, draftId: current.eventId })
  return { uid: candidate }
}

/** Provider setup follows the committed receipt; retries reuse the candidate within
 * the transaction and can repair unknown Auth outcomes without reserving another ID.
 */
export async function registerLineChat(
  input: RegistrationInput,
  ports: {
    newId: () => string
    now: () => number
    work: UnitOfWork
    store: (scope: TransactionScope) => RegistrationStore
    ensureUser: (id: string) => Promise<unknown>
  },
): Promise<RegistrationResult> {
  const id = ports.newId()
  const result = await ports.work.run((scope) =>
    registerLine(ports.store(scope), input, id, ports.now()),
  )
  if (!result || typeof result === 'string' || 'status' in result) return result
  await ports.ensureUser(result.uid)
  return 'created'
}
