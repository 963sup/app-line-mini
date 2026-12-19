import type { PrivateDestination } from '../../../domain/identity/line-binding.ts'
import type { UnitOfWork } from '../../../../../../core/transaction/unit-of-work.ts'
import type { TransactionScope } from '../../../../../../core/transaction/scope.ts'
import type { RegistrationStore } from '../../ports/out/identity/register-line.ts'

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
