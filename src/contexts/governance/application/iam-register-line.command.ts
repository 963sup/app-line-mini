import type { UnitOfWork } from '../../../core/transaction/transaction-unit-of-work.core.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import type { RegistrationStore } from '../ports/outbound/iam-register-line.out-port.ts'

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
