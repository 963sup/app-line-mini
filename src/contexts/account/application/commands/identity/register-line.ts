import { parseUsername } from '../../../../../core/resource/namespace.ts'
import { decideUsername } from '../../../domain/username/username.ts'
import { usernameBindings } from '../../services/username/username.ts'
import type { UsernameStore } from '../../ports/out/username/username-store.ts'
import type { resolveLineBinding } from '../../../domain/identity/line-binding.ts'

export type RegistrationStep = {
  eventId: string
  timestamp: number
  expires: number
  stage: 'name' | 'username' | 'closed' | 'created'
  displayName?: string
  uid?: string
}

export interface RegistrationStore {
  step: () => Promise<RegistrationStep | undefined>
  save: (step: RegistrationStep) => void
  identity: () => Promise<ReturnType<typeof resolveLineBinding>>
  names: UsernameStore
  create: (uid: string, displayName: string, name: string) => void
}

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
