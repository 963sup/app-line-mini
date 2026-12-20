import { upstream } from '../../../http/request/http-upstream.server.ts'
import { lineApiOrigin } from '../config/line-api-origin.server.ts'

export async function userInfoSubject(liffAccessToken: string): Promise<unknown> {
  const info = await upstream(
    lineApiOrigin() + '/oauth2/v2.1/userinfo',
    {
      headers: { Authorization: 'Bearer ' + liffAccessToken },
    },
    undefined,
    5000,
  )
  return (await info.json())?.sub
}
