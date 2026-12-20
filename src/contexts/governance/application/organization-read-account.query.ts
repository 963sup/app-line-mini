import { canReadAccount } from '../domain/organization-account-access-account.policy.ts'
import type { Principal } from '../../../core/identity/identity-principal.core.ts'
import type { AccountAccess } from '../ports/outbound/organization-read-account.out-port.ts'

export async function readAccount(
  actor: Principal,
  input: { accountId?: string },
  access: AccountAccess,
) {
  const id = input.accountId ?? actor.subject
  if (!canReadAccount(actor.subject, id) || (access.canRead && !access.canRead(actor.subject, id)))
    return { status: 'forbidden' } as const
  const account = await access.find(id)
  if (!account) return { status: 'unauthenticated' } as const
  if (account.id !== id) return { status: 'forbidden' } as const
  return { status: 'ok', account: { id: account.id, createdAt: account.createdAt } } as const
}
