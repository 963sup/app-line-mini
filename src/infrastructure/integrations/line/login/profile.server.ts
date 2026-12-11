import { lineApiOrigin } from '../config/api-origin.server.ts'

export async function userInfoSubject(liffAccessToken: string): Promise<unknown> {
  const info = await fetch(lineApiOrigin() + '/oauth2/v2.1/userinfo', {
    headers: { Authorization: 'Bearer ' + liffAccessToken },
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  })
  if (!info.ok) throw info.status
  return (await info.json())?.sub
}
