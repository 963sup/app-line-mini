import { authenticateLineAccount } from '../../../adapters/in/line/principal.server.ts'
import { authenticateRequest } from '../../../adapters/in/http/principal.server.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import { loginChannelId } from '../../../infrastructure/integrations/line/login/config.server.ts'
/** @publicServerContract */
import { lineIdentity } from './line-identity.server.ts'

export type { Principal } from '../../../core/identity/principal.ts'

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
