import type { Principal } from '../../../core/identity/identity-principal.core.ts'
import type { LineIdentity } from '../../../contexts/governance/contracts/iam-public.api.ts'

// LINE events reach this adapter only after platform signature verification.
export async function authenticateLineAccount(
  accountId: string,
  loginChannelId: () => string,
  lineIdentity: Pick<LineIdentity, 'uidForRegisteredLineUser'>,
): Promise<Principal | undefined> {
  if (!/^U[0-9a-f]{32}$/i.test(accountId)) return undefined
  const channelId = loginChannelId()
  const subject = await lineIdentity.uidForRegisteredLineUser(channelId, accountId)
  return subject ? { subject } : undefined
}
