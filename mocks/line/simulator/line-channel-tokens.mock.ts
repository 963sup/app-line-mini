import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { text } from 'node:stream/consumers'
import {
  channelId,
  channelSecret,
  clientAssertion,
  miniAppToken,
} from '../../fixtures/fixtures-line-api-fixtures.mock.ts'

export function channelTokenSimulator() {
  const tokens = new Map<string, { expires: number; family: string; kid?: string }>()
  const valid = (key: string) => (tokens.get(key)?.expires ?? 0) > Date.now()
  return {
    authorized(header?: string) {
      const key = header?.startsWith('Bearer ') ? header.slice(7) : ''
      return key === miniAppToken || valid(key)
    },
    async handle(request: IncomingMessage, response: ServerResponse) {
      const send = (status: number, body: object = {}) =>
        response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
      const url = new URL(request.url!, 'http://localhost')
      const path = url.pathname
      const form =
        request.method === 'GET' ? url.searchParams : new URLSearchParams(await text(request))
      const secret =
        form.get('client_id') === channelId && form.get('client_secret') === channelSecret
      const assertion =
        form.get('client_assertion_type') ===
          'urn:ietf:params:oauth:client-assertion-type:jwt-bearer' &&
        form.get('client_assertion') === clientAssertion
      if (path === '/oauth2/v2.1/tokens/kid' && request.method === 'GET') {
        if (!assertion) return send(401)
        const kids = Array.from(tokens).flatMap(([key, token]) =>
          valid(key) && token.kid ? [token.kid] : [],
        )
        return send(200, { kids })
      }
      const stateless = path === '/oauth2/v3/token'
      const short = path.startsWith('/v2/oauth/')
      const family = stateless ? 'stateless' : short ? 'short' : 'jwt'
      if (
        ['/oauth2/v3/token', '/oauth2/v2.1/token', '/v2/oauth/accessToken'].includes(path) &&
        request.method === 'POST'
      ) {
        if (
          form.get('grant_type') !== 'client_credentials' ||
          !(stateless ? secret || assertion : short ? secret : assertion)
        )
          return send(401)
        const key = randomUUID()
        const expiresIn = stateless ? 900 : short ? 2592000 : 3600
        const kid = family === 'jwt' ? randomUUID() : undefined
        tokens.set(key, { family, expires: Date.now() + expiresIn * 1000, kid })
        return send(200, {
          access_token: key,
          expires_in: expiresIn,
          token_type: 'Bearer',
          ...(kid ? { key_id: kid } : {}),
        })
      }
      const key = form.get('access_token') ?? ''
      const token = tokens.get(key)
      if (!token || !valid(key) || token.family !== family) return send(400)
      if (path.endsWith('/verify') && request.method === (short ? 'POST' : 'GET'))
        return send(200, {
          client_id: channelId,
          expires_in: Math.ceil((token.expires - Date.now()) / 1000),
        })
      if (path.endsWith('/revoke') && request.method === 'POST' && (short || secret)) {
        tokens.delete(key)
        return send(200)
      }
      return send(400)
    },
  }
}
