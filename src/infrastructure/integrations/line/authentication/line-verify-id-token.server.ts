import {
  discardUpstreamBody,
  upstreamResponse,
} from '../../../http/request/http-upstream.server.ts'
import { lineApiOrigin } from '../config/line-api-origin.server.ts'

type LineActor = { subject: string; displayName: string | null }

function lineVerifier(channelId: string) {
  return async (idToken: string, nonce?: string): Promise<LineActor | null> => {
    const res = await upstreamResponse(
      lineApiOrigin() + '/oauth2/v2.1/verify',
      {
        method: 'POST',
        body: new URLSearchParams({
          id_token: idToken,
          client_id: channelId,
          ...(nonce ? { nonce } : {}),
        }),
      },
      5000,
    )
    if (!res.ok) {
      await discardUpstreamBody(res)
      if (res.status === 400 || res.status === 401) return null
      throw res.status
    }
    const data = await res.json()
    if (
      !data ||
      data.aud !== channelId ||
      data.iss !== 'https://access.line.me' ||
      (nonce !== undefined && data.nonce !== nonce) ||
      typeof data.exp !== 'number' ||
      !Number.isFinite(data.exp) ||
      data.exp <= Date.now() / 1000 ||
      typeof data.sub !== 'string' ||
      !data.sub
    )
      return null
    return { subject: data.sub, displayName: typeof data.name === 'string' ? data.name : null }
  }
}

export function verifyLineEntry(mini: string, login: string) {
  const verifyMini = lineVerifier(mini)
  const verifyLogin = lineVerifier(login)
  return async (credential: string) => {
    // Untrusted routing hint only. LINE must still verify every accepted credential.
    const parts = credential.split('.')
    if (parts.length === 3) {
      let audience: unknown
      try {
        audience = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))?.aud
      } catch {
        return null
      }
      if (audience === login) return verifyLogin(credential)
      if (audience === mini) return verifyMini(credential)
      return null
    }
    return (await verifyMini(credential)) ?? verifyLogin(credential)
  }
}
