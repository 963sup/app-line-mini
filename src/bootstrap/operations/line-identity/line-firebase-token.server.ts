import { registeredBindingState } from '../account/line-identity.server.ts'
import { exchangeLineCredential } from '../../../contexts/account/contracts/application.ts'
import { lineEntries } from '../../../environments/line.ts'
import { loginChannelId } from '../../../infrastructure/integrations/line/login/config.server.ts'
import { lineIdentity } from '../account/line-identity.server.ts'
import { lineVerifier } from '../../../infrastructure/integrations/line/authentication/verify-id-token.server.ts'

export function parseLineTokenExchangeInput(input: unknown): { idToken: string } {
  if (
    !input ||
    typeof input !== 'object' ||
    !('idToken' in input) ||
    typeof input.idToken !== 'string' ||
    !input.idToken.trim() ||
    input.idToken.length > 8192
  ) {
    throw new Error('需要有效的 ID token')
  }
  return { idToken: input.idToken }
}

export async function exchangeLineToken(request: Request) {
  const headers = { 'cache-control': 'private, no-store' }
  if (request.method !== 'POST' || request.headers.get('origin') !== new URL(request.url).origin)
    return Response.json({ error: 'Invalid request origin or method' }, { status: 403, headers })
  let idToken: string
  let referral: string | undefined
  try {
    const input = await request.json()
    idToken = parseLineTokenExchangeInput(input).idToken
    if (input.registerWithReferral !== undefined) {
      if (
        typeof input.registerWithReferral !== 'string' ||
        !/^[a-zA-Z0-9_-]{1,128}$/.test(input.registerWithReferral)
      )
        return Response.json({ error: '無效的推薦連結' }, { status: 400, headers })
      referral = input.registerWithReferral
    }
  } catch {
    return Response.json({ error: 'Invalid token request' }, { status: 400, headers })
  }
  const channelId = loginChannelId()
  let canRegister = false
  const result = await exchangeLineCredential(idToken, {
    verify: async (credential) =>
      (await lineVerifier(lineEntries.miniApp.channelId)(credential)) ??
      lineVerifier(channelId)(credential),
    tokenForRegisteredSubject: async (subject) => {
      const binding = await registeredBindingState(channelId, subject)
      canRegister = binding.state === 'unregistered'
      if (canRegister) {
        if (!referral) return undefined
        await lineIdentity.registerVerifiedLineIdentity(channelId, subject, undefined, referral)
      }
      return lineIdentity.tokenForRegisteredLineUser(channelId, subject)
    },
  })
  if (result.status === 'unauthenticated')
    return Response.json({ error: 'LINE ID token verification failed' }, { status: 401, headers })
  if (result.status === 'forbidden')
    return Response.json(
      { error: 'No active registered account', canRegister },
      { status: 403, headers },
    )
  return Response.json({ customToken: result.customToken }, { headers })
}
