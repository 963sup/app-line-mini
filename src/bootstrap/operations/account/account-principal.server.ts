import { authenticateLineAccount } from '../../../contexts/governance/adapters/inbound/line/line-principal.server.ts'
import { authenticateRequest } from '../../../contexts/governance/adapters/inbound/http/http-principal.server.ts'
import type { Principal } from '../../../core/identity/identity-principal.core.ts'
import { loginChannelId } from '../../../infrastructure/integrations/line/login/line-config.server.ts'
/** @publicServerContract */
import { lineIdentity } from './account-line-identity.server.ts'

export type { Principal } from '../../../core/identity/identity-principal.core.ts'

export function withPrincipal<TInput, TResult>(
  request: Request,
  input: TInput,
  perform: (actor: Principal, fields: TInput) => TResult,
): Promise<Awaited<TResult> | { status: 'unauthenticated' | 'forbidden' }> {
  return authenticateRequest(lineIdentity, request, input, perform)
}

export function principalForLineAccount(accountId: string): Promise<Principal | undefined> {
  return authenticateLineAccount(accountId, loginChannelId, lineIdentity)
}
