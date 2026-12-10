import { lineApiOrigin } from '../config/api-origin.server.ts'
export type LineActor = { subject: string; displayName: string | null }

export function lineVerifier(channelId: string) {
  return async (idToken: string, nonce?: string): Promise<LineActor | null> => {
    const res = await fetch(lineApiOrigin() + '/oauth2/v2.1/verify', {
      method: 'POST',
      body: new URLSearchParams({
        id_token: idToken,
        client_id: channelId,
        ...(nonce ? { nonce } : {}),
      }),
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    })
    if (res.status === 400 || res.status === 401) return null
    if (!res.ok) throw res.status
    const data = await res.json()
    if (
      !data ||
      data.aud !== channelId ||
      data.iss !== 'https://access.line.me' ||
      (nonce !== undefined && data.nonce !== nonce) ||
      typeof data.exp !== 'number' ||
      data.exp <= Date.now() / 1000 ||
      typeof data.sub !== 'string' ||
      !data.sub
    )
      return null
    return { subject: data.sub, displayName: typeof data.name === 'string' ? data.name : null }
  }
}
