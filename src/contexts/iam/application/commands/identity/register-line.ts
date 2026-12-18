import type { PrivateDestination } from '../../../domain/identity/line-binding.ts'
import type { UnitOfWork } from '../../../../../core/transaction/unit-of-work.ts'
import type { TransactionScope } from '../../../../../core/transaction/scope.ts'
import type { RegistrationStore } from '../../ports/out/identity/register-line.ts'
import { parseUsername } from '../../../../../core/resource/namespace.ts'
import { decideUsername } from '../../../domain/username/username.ts'
import { usernameBindings } from '../../services/username/username.ts'

/** Only the signed conversation can advance its draft. Never assign a name to an existing UID. */
export async function registerLine(
  store: RegistrationStore,
  input: { eventId: string; timestamp: number; text: string },
  candidate: string,
  now: number,
) {
  const { eventId, timestamp, text } = input
  const ttl = 10 * 60_000
  if (
    !eventId ||
    !Number.isSafeInteger(timestamp) ||
    timestamp > now + 60_000 ||
    timestamp + ttl <= now
  )
    return
  const current = await store.step()
  const start = text === '註冊'
  if (current && (current.eventId === eventId || timestamp <= current.timestamp)) {
    if (current.eventId !== eventId || current.expires <= now) return
    if (current.stage === 'created') {
      const identity = await store.identity()
      if (identity.state === 'registered' && identity.uid === current.uid)
        return { uid: identity.uid }
    } else if (current.stage !== 'closed') return current.stage
    return
  }
  const event = { eventId, timestamp }
  if (start) {
    const identity = await store.identity()
    if (identity.state !== 'unregistered') return identity.state
    store.save({ ...event, stage: 'name', expires: timestamp + ttl })
    return 'name'
  }
  if (!current || current.stage === 'closed' || current.stage === 'created') return
  const expires = current.expires
  if (now >= expires || text === '取消') {
    store.save({ ...event, stage: 'closed', expires })
    return now >= expires ? 'expired' : 'cancelled'
  }
  if (current.stage === 'name') {
    if (!text || Array.from(text).length > 50 || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(text))
      return 'invalidName'
    store.save({ ...event, expires, stage: 'username', displayName: text })
    return 'username'
  }
  const name = parseUsername(text)
  if (!name || !current.displayName) return 'invalidUsername'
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
  if (decision.status !== 'bind') return 'taken'
  store.names.reserve(name, target)
  store.create(candidate, current.displayName, name)
  store.save({ ...event, stage: 'created', expires, uid: candidate })
  return { uid: candidate }
}

/** Create or reuse a verified identity atomically. Provider setup runs only after a successful commit. */
export async function registerVerifiedLineIdentity(
  input: { displayName?: string; referredBy?: string },
  ports: {
    work: UnitOfWork
    enrollment: (scope: TransactionScope) => {
      identity: RegistrationStore['identity']
      referrer: (id: string) => Promise<{ id: string; type: unknown }>
      create: (uid: string, displayName: string, referredBy?: string) => void
    }
    ensureUser: (uid: string) => Promise<unknown>
  },
) {
  const candidate = 'line-' + crypto.randomUUID()
  const uid = await ports.work.run(async (scope) => {
    const store = ports.enrollment(scope)
    const identity = await store.identity()
    if (identity.state === 'conflict') throw Error('LINE 身分綁定衝突，需核實既有帳戶')
    if (identity.state === 'registered') return identity.uid
    const referrer = input.referredBy ? await store.referrer(input.referredBy) : undefined
    store.create(
      candidate,
      input.displayName ?? 'LINE 使用者',
      referrer?.type === 'user' ? referrer.id : undefined,
    )
    return candidate
  })
  await ports.ensureUser(uid)
  return uid
}

/** Keep the candidate stable across transaction retries. An unknown Auth outcome can be
 * retried with the same registration receipt without taking another username. */
export async function registerLineChat(
  input: { eventId: string; timestamp: number; text: string },
  ports: {
    newId: () => string
    now: () => number
    work: UnitOfWork
    store: (scope: TransactionScope) => RegistrationStore
    ensureUser: (id: string) => Promise<unknown>
  },
) {
  const candidate = 'line-' + ports.newId()
  const result = await ports.work.run((scope) =>
    registerLine(ports.store(scope), input, candidate, ports.now()),
  )
  if (!result || typeof result === 'string') return result
  await ports.ensureUser(result.uid)
  return 'created' as const
}

export async function updateLinePreference(
  input: PrivateDestination,
  ports: {
    principal: (to: string) => Promise<{ subject: string } | undefined>
    work: () => UnitOfWork
    record: (scope: TransactionScope, id: string, input: PrivateDestination) => Promise<boolean>
  },
) {
  const actor = await ports.principal(input.to)
  if (!actor) return false
  return ports.work().run((scope) => ports.record(scope, actor.subject, input))
}
